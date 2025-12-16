# Wavepilots Token (WVP)

A Polygon-based service marketplace where Pilots (service providers) can create Waves (services) and Wavers (service seekers) can discover and pay for services.

## Overview

Wavepilots is a decentralized service marketplace built on Polygon network:

- **Pilots**: Service providers who create and offer services (Waves) at hourly rates
- **Wavers**: Service seekers who browse the marketplace and pay for services
- **WVP Token**: The native token used for payments and transactions

## Features

- ERC20 token (WVP) for payments
- Service marketplace where Pilots can list their services
- Hourly rate-based service pricing
- QR code payment system
- Escrow-based payment protection
- User role management (Pilot/Waver)

## Project Structure

```
WVP/
├── contracts/          # Smart contracts
│   ├── WVP.sol         # ERC20 token contract
│   └── WaveMarketplace.sol  # Main marketplace contract
├── scripts/            # Deployment scripts
├── test/              # Test files
└── hardhat.config.js  # Hardhat configuration
```

## Installation

```bash
npm install
```

## Compile Contracts

```bash
npm run compile
```

## Test

```bash
npm run test
```

## Deployment

### Local Network
```bash
npm run deploy:local
```

### Polygon Mumbai (Testnet)
```bash
npm run deploy:mumbai
```

### Polygon Mainnet
```bash
npm run deploy:polygon
```

## Environment Variables

Create a `.env` file with:

```
PRIVATE_KEY=your_private_key_here
POLYGON_RPC_URL=https://polygon-rpc.com
MUMBAI_RPC_URL=https://rpc-mumbai.maticvigil.com
POLYGONSCAN_API_KEY=your_polygonscan_api_key
```

## Smart Contracts

### WVP.sol
ERC20 token contract for Wavepilots Token.

### WaveMarketplace.sol
Main marketplace contract that handles:
- User registration (Pilot/Waver roles)
- Wave creation and management
- Service discovery
- Payment processing with escrow
- Service completion and fund release

## License

MIT

