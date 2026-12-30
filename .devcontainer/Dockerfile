FROM ubuntu:26.04

# Install build dependencies for MicroPython RP2 (Raspberry Pi Pico),
# Node.js for the app/ tests, and libcairo2 for cairosvg
RUN apt-get update && apt-get install -y \
    build-essential \
    cmake \
    python3 \
    python3-pip \
    git \
    gcc-arm-none-eabi \
    libnewlib-arm-none-eabi \
    wget \
    unzip \
    nodejs \
    npm \
    libcairo2 \
    && rm -rf /var/lib/apt/lists/*

# Use /workspaces to match Codespaces defaults
WORKDIR /workspaces

# Set default shell
SHELL ["/bin/bash", "-c"]

# Install Python requirements (--break-system-packages: Ubuntu blocks system-wide pip installs by default)
COPY requirements.txt /tmp/devcontainer-requirements.txt
RUN pip3 install --no-cache-dir --break-system-packages -r /tmp/devcontainer-requirements.txt && rm -f /tmp/devcontainer-requirements.txt

# Display build instructions on container start
CMD ["bash"]
