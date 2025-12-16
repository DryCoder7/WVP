# Smart Contracts Architecture

## Overview

The Wavepilots Token (WVP) project consists of two main smart contracts deployed on the Polygon network:

1. **WVP.sol** - ERC20 Token Contract
2. **WaveMarketplace.sol** - Service Marketplace Contract

## Contract Details

### WVP.sol - Token Contract

**Purpose**: ERC20 token for the Wavepilots platform

**Features**:
- Standard ERC20 implementation with burnable functionality
- Initial supply: 1 billion WVP tokens
- Mintable by owner (for future token distribution)
- Uses OpenZeppelin's battle-tested contracts

**Key Functions**:
- `mint(address to, uint256 amount)` - Mint new tokens (owner only)
- `burn(uint256 amount)` - Burn tokens (any holder)
- Standard ERC20 functions (transfer, approve, etc.)

### WaveMarketplace.sol - Marketplace Contract

**Purpose**: Main marketplace for service discovery, booking, and payment processing

**Features**:
- User role management (Pilot/Waver)
- Wave (service) creation and management
- Service booking with escrow payments
- Service execution workflow
- Platform fee collection
- Reentrancy protection

**User Roles**:
- **Pilot** (Role 1): Service providers who create and offer services
- **Waver** (Role 2): Service seekers who book and pay for services

**Service Status Flow**:
1. `Active` - Service is booked and waiting to start
2. `InProgress` - Service has started
3. `Completed` - Service finished, payment released
4. `Cancelled` - Service cancelled, refund issued

**Key Functions**:

#### User Management
- `registerUser(UserRole role)` - Register as Pilot or Waver
- `getUserInfo(address userAddress)` - Get user information

#### Wave Management
- `createWave(string title, string description, uint256 hourlyRate)` - Create a new service (Pilot only)
- `updateWaveStatus(uint256 waveId, bool isActive)` - Enable/disable wave (Pilot only)
- `getActiveWaves()` - Get all active waves in marketplace
- `getWavesByPilot(address pilot)` - Get waves created by a pilot
- `getWaveInfo(uint256 waveId)` - Get wave details

#### Service Booking
- `bookService(uint256 waveId, uint256 hours)` - Book a service and pay (Waver only)
- `getBookingInfo(uint256 bookingId)` - Get booking details
- `getBookingsByWaver(address waver)` - Get all bookings by a waver

#### Service Execution
- `startService(uint256 bookingId)` - Start service (Pilot only)
- `completeService(uint256 bookingId)` - Complete service and release payment (Pilot only)
- `cancelService(uint256 bookingId)` - Cancel service and refund (Waver or Pilot)

#### Platform Management
- `setPlatformFee(uint256 feePercentage)` - Set platform fee (owner only)
- `withdrawPlatformFees()` - Withdraw collected fees (owner only)

## Payment Flow

1. **Booking**: Waver approves WVP tokens and calls `bookService()`
   - Tokens are transferred to marketplace contract (escrow)
   - Booking is created with status `Active`

2. **Service Start**: Pilot calls `startService()`
   - Status changes to `InProgress`
   - Start time is recorded

3. **Service Completion**: Pilot calls `completeService()`
   - Status changes to `Completed`
   - Payment is calculated (total - platform fee)
   - Tokens are transferred to pilot
   - User statistics are updated

4. **Cancellation**: Either party can cancel before completion
   - Status changes to `Cancelled`
   - Full refund is issued to waver

## Platform Fees

- Default platform fee: 2.5% (250 basis points)
- Fee is deducted from total payment when service is completed
- Fees accumulate in the marketplace contract
- Owner can withdraw fees using `withdrawPlatformFees()`

## Security Features

- **ReentrancyGuard**: Prevents reentrancy attacks on payment functions
- **Access Control**: Role-based access using OpenZeppelin's Ownable
- **Input Validation**: All functions validate inputs and user permissions
- **Safe Math**: Solidity 0.8.20 has built-in overflow protection

## Gas Optimization

- Uses events for off-chain indexing
- Efficient storage patterns
- Batch operations where possible
- Optimizer enabled (200 runs)

## Deployment

Contracts are deployed in the following order:
1. WVP Token (deployed first)
2. WaveMarketplace (references WVP token address)

## Integration Notes

### For Frontend Developers

1. **Contract Addresses**: Load from `deployments/{network}.json`
2. **ABIs**: Generated in `artifacts/contracts/` after compilation
3. **Events**: Listen to events for real-time updates:
   - `ServiceBooked` - New booking created
   - `ServiceStarted` - Service execution begins
   - `ServiceCompleted` - Service finished, payment released
   - `PaymentReleased` - Payment transferred to pilot

### For QR Code Integration

The QR code should contain:
- Contract address: WaveMarketplace address
- Function: `bookService(uint256 waveId, uint256 hours)`
- Parameters: waveId and hours
- Token approval: Waver must approve WVP tokens first

Example QR code data structure:
```json
{
  "contract": "0x...",
  "function": "bookService",
  "waveId": 1,
  "hours": 2,
  "approveAmount": "10000"
}
```

## Testing

Comprehensive test suite covers:
- User registration
- Wave creation
- Service booking
- Payment processing
- Service execution
- Cancellation and refunds

Run tests with: `npm run test`

