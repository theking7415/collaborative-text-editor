/**
 * Operational Transformation Transformer
 * Implements OT algorithms for INSERT and DELETE operations
 * Based on the algorithm described in claude.md
 */

/**
 * Transform two operations that happened concurrently
 * @param {Object} op1 - First operation
 * @param {Object} op2 - Second operation
 * @returns {Object} Transformed operations { op1Prime, op2Prime }
 */
function transform(op1, op2) {
  const op1Prime = { ...op1 };
  const op2Prime = { ...op2 };

  // INSERT vs INSERT
  if (op1.type === 'insert' && op2.type === 'insert') {
    return transformInsertInsert(op1Prime, op2Prime);
  }

  // INSERT vs DELETE
  if (op1.type === 'insert' && op2.type === 'delete') {
    return transformInsertDelete(op1Prime, op2Prime);
  }

  // DELETE vs INSERT
  if (op1.type === 'delete' && op2.type === 'insert') {
    const result = transformInsertDelete(op2Prime, op1Prime);
    return { op1Prime: result.op2Prime, op2Prime: result.op1Prime };
  }

  // DELETE vs DELETE
  if (op1.type === 'delete' && op2.type === 'delete') {
    return transformDeleteDelete(op1Prime, op2Prime);
  }

  // FORMAT vs INSERT
  if (op1.type === 'format' && op2.type === 'insert') {
    return transformFormatInsert(op1Prime, op2Prime);
  }

  // INSERT vs FORMAT
  if (op1.type === 'insert' && op2.type === 'format') {
    const result = transformFormatInsert(op2Prime, op1Prime);
    return { op1Prime: result.op2Prime, op2Prime: result.op1Prime };
  }

  // FORMAT vs DELETE
  if (op1.type === 'format' && op2.type === 'delete') {
    return transformFormatDelete(op1Prime, op2Prime);
  }

  // DELETE vs FORMAT
  if (op1.type === 'delete' && op2.type === 'format') {
    const result = transformFormatDelete(op2Prime, op1Prime);
    return { op1Prime: result.op2Prime, op2Prime: result.op1Prime };
  }

  // FORMAT vs FORMAT - both can proceed independently
  if (op1.type === 'format' && op2.type === 'format') {
    return transformFormatFormat(op1Prime, op2Prime);
  }

  return { op1Prime, op2Prime };
}

/**
 * Transform INSERT vs INSERT
 * When two users insert at the same or nearby positions
 */
function transformInsertInsert(op1, op2) {
  if (op1.position < op2.position) {
    // op1 is before op2, op2's position needs to shift right
    op2.position += op1.content.length;
  } else if (op1.position > op2.position) {
    // op2 is before op1, op1's position needs to shift right
    op1.position += op2.content.length;
  } else {
    // Same position - use userId as tiebreaker for deterministic ordering
    if (op1.userId < op2.userId) {
      // op1 goes first (lower userId wins)
      op2.position += op1.content.length;
    } else {
      // op2 goes first
      op1.position += op2.content.length;
    }
  }

  return { op1Prime: op1, op2Prime: op2 };
}

/**
 * Transform INSERT vs DELETE
 * When one user inserts while another deletes
 */
function transformInsertDelete(insertOp, deleteOp) {
  const deleteEnd = deleteOp.position + (deleteOp.length || 1);

  if (insertOp.position <= deleteOp.position) {
    // Insert is before delete, shift delete position right
    deleteOp.position += insertOp.content.length;
  } else if (insertOp.position >= deleteEnd) {
    // Insert is after delete, shift insert position left
    insertOp.position -= (deleteOp.length || 1);
  } else {
    // Insert is within delete range
    // Keep insert position, adjust delete to account for inserted content
    deleteOp.length = (deleteOp.length || 1) + insertOp.content.length;
  }

  return { op1Prime: insertOp, op2Prime: deleteOp };
}

/**
 * Transform DELETE vs DELETE
 * When two users delete overlapping ranges
 */
function transformDeleteDelete(op1, op2) {
  const op1End = op1.position + (op1.length || 1);
  const op2End = op2.position + (op2.length || 1);

  // No overlap - adjust positions
  if (op1End <= op2.position) {
    // op1 is completely before op2
    op2.position -= (op1.length || 1);
  } else if (op2End <= op1.position) {
    // op2 is completely before op1
    op1.position -= (op2.length || 1);
  } else {
    // Overlapping deletes - need to handle carefully
    const overlapStart = Math.max(op1.position, op2.position);
    const overlapEnd = Math.min(op1End, op2End);
    const overlapLength = overlapEnd - overlapStart;

    // Adjust op1
    if (op2.position < op1.position) {
      op1.position -= Math.min(op2.length || 1, op1.position - op2.position);
    }
    op1.length = Math.max(0, (op1.length || 1) - overlapLength);

    // Adjust op2
    if (op1.position < op2.position) {
      op2.position -= Math.min(op1.length || 1, op2.position - op1.position);
    }
    op2.length = Math.max(0, (op2.length || 1) - overlapLength);
  }

  return { op1Prime: op1, op2Prime: op2 };
}

/**
 * Apply an operation to a document string
 * @param {string} document - Current document content
 * @param {Object} operation - Operation to apply
 * @returns {string} Updated document content
 */
function applyOperation(document, operation) {
  if (operation.type === 'insert') {
    return (
      document.substring(0, operation.position) +
      operation.content +
      document.substring(operation.position)
    );
  }

  if (operation.type === 'delete') {
    const length = operation.length || 1;
    return (
      document.substring(0, operation.position) +
      document.substring(operation.position + length)
    );
  }

  return document;
}

/**
 * Transform FORMAT vs INSERT
 * When one user formats while another inserts
 */
function transformFormatInsert(formatOp, insertOp) {
  if (insertOp.position <= formatOp.position) {
    // Insert is before format, shift format position right
    formatOp.position += insertOp.content.length;
  } else if (insertOp.position < formatOp.position + formatOp.length) {
    // Insert is within format range, extend format length
    formatOp.length += insertOp.content.length;
  }
  // Insert is after format, no change needed

  return { op1Prime: formatOp, op2Prime: insertOp };
}

/**
 * Transform FORMAT vs DELETE
 * When one user formats while another deletes
 */
function transformFormatDelete(formatOp, deleteOp) {
  const deleteEnd = deleteOp.position + (deleteOp.length || 1);
  const formatEnd = formatOp.position + formatOp.length;

  // Delete is completely before format
  if (deleteEnd <= formatOp.position) {
    formatOp.position -= (deleteOp.length || 1);
    return { op1Prime: formatOp, op2Prime: deleteOp };
  }

  // Delete is completely after format
  if (deleteOp.position >= formatEnd) {
    return { op1Prime: formatOp, op2Prime: deleteOp };
  }

  // Delete overlaps with format range
  const overlapStart = Math.max(formatOp.position, deleteOp.position);
  const overlapEnd = Math.min(formatEnd, deleteEnd);
  const overlapLength = overlapEnd - overlapStart;

  if (deleteOp.position < formatOp.position) {
    // Delete starts before format
    const deletedBeforeFormat = formatOp.position - deleteOp.position;
    formatOp.position -= deletedBeforeFormat;
  }

  formatOp.length -= overlapLength;

  // If format range is completely deleted, make length 0
  if (formatOp.length < 0) {
    formatOp.length = 0;
  }

  return { op1Prime: formatOp, op2Prime: deleteOp };
}

/**
 * Transform FORMAT vs FORMAT
 * When two users format overlapping ranges
 * Both operations can proceed - last one wins for overlapping attributes
 */
function transformFormatFormat(op1, op2) {
  // No transformation needed - both formats can be applied
  // If they overlap, the later one will overwrite conflicting attributes
  return { op1Prime: op1, op2Prime: op2 };
}

/**
 * Transform an operation against a list of concurrent operations
 * @param {Object} operation - Operation to transform
 * @param {Array} concurrentOps - Array of concurrent operations
 * @returns {Object} Transformed operation
 */
function transformAgainstList(operation, concurrentOps) {
  let transformedOp = { ...operation };

  for (const concurrentOp of concurrentOps) {
    const result = transform(transformedOp, concurrentOp);
    transformedOp = result.op1Prime;
  }

  return transformedOp;
}

module.exports = {
  transform,
  transformInsertInsert,
  transformInsertDelete,
  transformDeleteDelete,
  transformFormatInsert,
  transformFormatDelete,
  transformFormatFormat,
  applyOperation,
  transformAgainstList
};
