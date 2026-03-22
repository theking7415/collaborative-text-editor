#!/bin/bash

# Azure VM Setup Script for Collaborative Text Editor
# Run this script on your Azure VM after connecting via SSH

set -e  # Exit on error

echo "====================================="
echo "CTE Azure Deployment Setup"
echo "====================================="

# Colors for output
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

echo -e "${GREEN}Step 1: Updating system...${NC}"
sudo apt update && sudo apt upgrade -y

echo -e "${GREEN}Step 2: Installing Docker...${NC}"
if ! command -v docker &> /dev/null; then
    curl -fsSL https://get.docker.com -o get-docker.sh
    sudo sh get-docker.sh
    sudo usermod -aG docker $USER
    rm get-docker.sh
    echo -e "${YELLOW}Docker installed. You'll need to log out and back in for docker group to take effect.${NC}"
else
    echo "Docker already installed."
fi

echo -e "${GREEN}Step 3: Installing Docker Compose...${NC}"
if ! command -v docker-compose &> /dev/null; then
    sudo curl -L "https://github.com/docker/compose/releases/latest/download/docker-compose-$(uname -s)-$(uname -m)" -o /usr/local/bin/docker-compose
    sudo chmod +x /usr/local/bin/docker-compose
else
    echo "Docker Compose already installed."
fi

echo -e "${GREEN}Step 4: Installing Git...${NC}"
if ! command -v git &> /dev/null; then
    sudo apt install git -y
else
    echo "Git already installed."
fi

echo -e "${GREEN}Step 5: Installing Node.js and npm...${NC}"
if ! command -v node &> /dev/null; then
    curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
    sudo apt install -y nodejs
else
    echo "Node.js already installed."
fi

echo -e "${GREEN}Step 6: Installing Nginx...${NC}"
if ! command -v nginx &> /dev/null; then
    sudo apt install nginx -y
    sudo systemctl enable nginx
else
    echo "Nginx already installed."
fi

echo ""
echo -e "${GREEN}====================================="
echo "Installation Complete!"
echo "=====================================${NC}"
echo ""
echo "Installed versions:"
docker --version
docker-compose --version
git --version
node --version
npm --version
nginx -v
echo ""
echo -e "${YELLOW}Next steps:${NC}"
echo "1. Clone your repository: git clone <your-repo-url>"
echo "2. Configure .env file with production credentials"
echo "3. Run: docker-compose up -d --build"
echo "4. Build frontend: cd frontend && npm install && npm run build"
echo "5. Configure Nginx (see AZURE_DEPLOYMENT.md)"
echo ""
echo -e "${YELLOW}Important:${NC} Log out and back in for Docker group to take effect!"
echo "Then run: newgrp docker"
