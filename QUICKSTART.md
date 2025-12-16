# Quick Start Guide

## Installation

```bash
# Install dependencies
npm install
```

## Local Development

### 1. Start Local Hardhat Network

```bash
npx hardhat node
```

This starts a local blockchain network on `http://localhost:8545`

### 2. Deploy Contracts (in a new terminal)

```bash
npm run deploy:local
```

This will:
- Deploy WVP token contract
- Deploy WaveMarketplace contract
- Save deployment addresses to `deployments/localhost.json`

### 3. Interact with Contracts

```bash
npx hardhat run scripts/interact.js --network localhost
```

This demonstrates:
- User registration (Pilot/Waver)
- Wave creation
- Service booking
- Service execution

## Testing

```bash
# Run all tests
npm run test

# Run specific test file
npx hardhat test test/WVP.test.js
npx hardhat test test/WaveMarketplace.test.js
```

## Polygon Testnet (Mumbai) Deployment

### Prerequisites

1. Create `.env` file:
```env
PRIVATE_KEY=your_private_key_here
MUMBAI_RPC_URL=https://rpc-mumbai.maticvigil.com
POLYGONSCAN_API_KEY=your_polygonscan_api_key
```

2. Get testnet MATIC from a faucet:
   - https://faucet.polygon.technology/
   - https://mumbaifaucet.com/

### Deploy

```bash
npm run deploy:mumbai
```

## Polygon Mainnet Deployment

### Prerequisites

1. Update `.env` with mainnet values:
```env
PRIVATE_KEY=your_private_key_here
POLYGON_RPC_URL=https://polygon-rpc.com
POLYGONSCAN_API_KEY=your_polygonscan_api_key
```

2. Ensure you have MATIC for gas fees

### Deploy

```bash
npm run deploy:polygon
```

## Common Workflows

### Register as Pilot

```javascript
const marketplace = await ethers.getContractAt("WaveMarketplace", marketplaceAddress);
await marketplace.registerUser(1); // 1 = Pilot
```

### Register as Waver

```javascript
await marketplace.registerUser(2); // 2 = Waver
```

### Create a Wave (Pilot)

```javascript
await marketplace.createWave(
  "Web Development",
  "Full stack development services",
  ethers.parseEther("100") // 100 WVP per hour
);
```

### Book a Service (Waver)

```javascript
// 1. Approve tokens
await wvpToken.approve(marketplaceAddress, ethers.parseEther("10000"));

// 2. Book service
await marketplace.bookService(1, 2); // waveId=1, hours=2
```

### Start Service (Pilot)

```javascript
await marketplace.startService(1); // bookingId=1
```

### Complete Service (Pilot)

```javascript
await marketplace.completeService(1); // bookingId=1
```

## Troubleshooting

### "Insufficient WVP balance"
- Transfer WVP tokens to the waver account
- Check token balance: `await wvpToken.balanceOf(waverAddress)`

### "Insufficient WVP allowance"
- Approve marketplace to spend tokens: `await wvpToken.approve(marketplaceAddress, amount)`

### "User not registered"
- Register user first: `await marketplace.registerUser(role)`

### "Only pilots can create waves"
- Ensure account is registered as Pilot (role 1)

### "Only wavers can book services"
- Ensure account is registered as Waver (role 2)

## Next Steps

1. **Frontend Integration**: Use contract ABIs from `artifacts/contracts/`
2. **QR Code Generation**: Implement QR codes for payment flow
3. **Event Listening**: Set up event listeners for real-time updates
4. **UI Development**: Build marketplace interface for Pilots and Wavers

## Support

For detailed contract documentation, see [CONTRACTS.md](./CONTRACTS.md)

