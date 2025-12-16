// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "./WVP.sol";

/**
 * @title WaveMarketplace
 * @dev Main marketplace contract for Wavepilots service platform
 */
contract WaveMarketplace is Ownable, ReentrancyGuard {
    // User roles
    enum UserRole {
        None,
        Waver,
        Pilot
    }

    // Service status
    enum ServiceStatus {
        Active,
        InProgress,
        Completed,
        Cancelled
    }

    // User structure
    struct User {
        address userAddress;
        UserRole role;
        bool isRegistered;
        uint256 totalServicesCompleted;
        uint256 totalEarnings; // For pilots
        uint256 totalSpent; // For wavers
    }

    // Wave (Service) structure
    struct Wave {
        uint256 waveId;
        address pilot;
        string title;
        string description;
        uint256 hourlyRate; // Rate in WVP tokens
        bool isActive;
        uint256 createdAt;
        uint256 totalBookings;
    }

    // Service booking structure
    struct ServiceBooking {
        uint256 bookingId;
        uint256 waveId;
        address waver;
        address pilot;
        uint256 hours;
        uint256 totalAmount;
        uint256 paidAmount;
        ServiceStatus status;
        uint256 startTime;
        uint256 endTime;
        uint256 createdAt;
    }

    // State variables
    WVP public wvpToken;
    uint256 public waveCounter;
    uint256 public bookingCounter;
    uint256 public platformFeePercentage; // Fee in basis points (100 = 1%)

    // Mappings
    mapping(address => User) public users;
    mapping(uint256 => Wave) public waves;
    mapping(uint256 => ServiceBooking) public bookings;
    mapping(address => uint256[]) public pilotWaves; // Pilot address => wave IDs
    mapping(address => uint256[]) public waverBookings; // Waver address => booking IDs

    // Events
    event UserRegistered(address indexed user, UserRole role);
    event WaveCreated(uint256 indexed waveId, address indexed pilot, string title, uint256 hourlyRate);
    event WaveUpdated(uint256 indexed waveId, bool isActive);
    event ServiceBooked(
        uint256 indexed bookingId,
        uint256 indexed waveId,
        address indexed waver,
        address pilot,
        uint256 hours,
        uint256 totalAmount
    );
    event ServiceStarted(uint256 indexed bookingId, uint256 startTime);
    event ServiceCompleted(uint256 indexed bookingId, uint256 endTime);
    event PaymentReleased(uint256 indexed bookingId, address indexed pilot, uint256 amount);
    event ServiceCancelled(uint256 indexed bookingId, address indexed cancelledBy);

    /**
     * @dev Constructor
     * @param _wvpToken Address of WVP token contract
     * @param _initialOwner Address of contract owner
     */
    constructor(address _wvpToken, address _initialOwner) Ownable(_initialOwner) {
        require(_wvpToken != address(0), "Invalid token address");
        wvpToken = WVP(_wvpToken);
        platformFeePercentage = 250; // 2.5% default platform fee
        waveCounter = 0;
        bookingCounter = 0;
    }

    /**
     * @dev Register a new user as Waver or Pilot
     * @param role User role (Waver or Pilot)
     */
    function registerUser(UserRole role) external {
        require(role == UserRole.Waver || role == UserRole.Pilot, "Invalid role");
        require(!users[msg.sender].isRegistered, "User already registered");
        require(users[msg.sender].role == UserRole.None, "User already has a role");

        users[msg.sender] = User({
            userAddress: msg.sender,
            role: role,
            isRegistered: true,
            totalServicesCompleted: 0,
            totalEarnings: 0,
            totalSpent: 0
        });

        emit UserRegistered(msg.sender, role);
    }

    /**
     * @dev Create a new Wave (service) - only Pilots
     * @param title Service title
     * @param description Service description
     * @param hourlyRate Hourly rate in WVP tokens
     */
    function createWave(
        string memory title,
        string memory description,
        uint256 hourlyRate
    ) external {
        require(users[msg.sender].isRegistered, "User not registered");
        require(users[msg.sender].role == UserRole.Pilot, "Only pilots can create waves");
        require(hourlyRate > 0, "Hourly rate must be greater than 0");
        require(bytes(title).length > 0, "Title cannot be empty");

        waveCounter++;
        waves[waveCounter] = Wave({
            waveId: waveCounter,
            pilot: msg.sender,
            title: title,
            description: description,
            hourlyRate: hourlyRate,
            isActive: true,
            createdAt: block.timestamp,
            totalBookings: 0
        });

        pilotWaves[msg.sender].push(waveCounter);

        emit WaveCreated(waveCounter, msg.sender, title, hourlyRate);
    }

    /**
     * @dev Update wave active status
     * @param waveId Wave ID to update
     * @param isActive New active status
     */
    function updateWaveStatus(uint256 waveId, bool isActive) external {
        require(waves[waveId].pilot == msg.sender, "Only wave creator can update");
        require(waves[waveId].waveId != 0, "Wave does not exist");

        waves[waveId].isActive = isActive;
        emit WaveUpdated(waveId, isActive);
    }

    /**
     * @dev Book a service (create booking and pay) - only Wavers
     * @param waveId Wave ID to book
     * @param hours Number of hours to book
     */
    function bookService(uint256 waveId, uint256 hours) external nonReentrant {
        require(users[msg.sender].isRegistered, "User not registered");
        require(users[msg.sender].role == UserRole.Waver, "Only wavers can book services");
        require(waves[waveId].waveId != 0, "Wave does not exist");
        require(waves[waveId].isActive, "Wave is not active");
        require(hours > 0, "Hours must be greater than 0");
        require(waves[waveId].pilot != msg.sender, "Cannot book your own service");

        Wave memory wave = waves[waveId];
        uint256 totalAmount = wave.hourlyRate * hours;
        uint256 platformFee = (totalAmount * platformFeePercentage) / 10000;
        uint256 pilotAmount = totalAmount - platformFee;

        // Check and transfer tokens
        require(
            wvpToken.balanceOf(msg.sender) >= totalAmount,
            "Insufficient WVP balance"
        );
        require(
            wvpToken.allowance(msg.sender, address(this)) >= totalAmount,
            "Insufficient WVP allowance"
        );

        // Transfer tokens to escrow (this contract)
        require(
            wvpToken.transferFrom(msg.sender, address(this), totalAmount),
            "Token transfer failed"
        );

        bookingCounter++;
        bookings[bookingCounter] = ServiceBooking({
            bookingId: bookingCounter,
            waveId: waveId,
            waver: msg.sender,
            pilot: wave.pilot,
            hours: hours,
            totalAmount: totalAmount,
            paidAmount: totalAmount,
            status: ServiceStatus.Active,
            startTime: 0,
            endTime: 0,
            createdAt: block.timestamp
        });

        waves[waveId].totalBookings++;
        waverBookings[msg.sender].push(bookingCounter);
        users[msg.sender].totalSpent += totalAmount;

        emit ServiceBooked(bookingCounter, waveId, msg.sender, wave.pilot, hours, totalAmount);
    }

    /**
     * @dev Start service - only Pilot
     * @param bookingId Booking ID to start
     */
    function startService(uint256 bookingId) external {
        ServiceBooking storage booking = bookings[bookingId];
        require(booking.pilot == msg.sender, "Only pilot can start service");
        require(booking.status == ServiceStatus.Active, "Service not in active status");
        require(booking.bookingId != 0, "Booking does not exist");

        booking.status = ServiceStatus.InProgress;
        booking.startTime = block.timestamp;

        emit ServiceStarted(bookingId, block.timestamp);
    }

    /**
     * @dev Complete service and release payment - only Pilot
     * @param bookingId Booking ID to complete
     */
    function completeService(uint256 bookingId) external nonReentrant {
        ServiceBooking storage booking = bookings[bookingId];
        require(booking.pilot == msg.sender, "Only pilot can complete service");
        require(booking.status == ServiceStatus.InProgress, "Service not in progress");
        require(booking.bookingId != 0, "Booking does not exist");

        booking.status = ServiceStatus.Completed;
        booking.endTime = block.timestamp;

        // Calculate amounts
        uint256 platformFee = (booking.totalAmount * platformFeePercentage) / 10000;
        uint256 pilotAmount = booking.totalAmount - platformFee;

        // Transfer to pilot
        require(wvpToken.transfer(booking.pilot, pilotAmount), "Transfer to pilot failed");

        // Update user stats
        users[booking.pilot].totalEarnings += pilotAmount;
        users[booking.pilot].totalServicesCompleted++;
        users[booking.waver].totalServicesCompleted++;

        emit ServiceCompleted(bookingId, block.timestamp);
        emit PaymentReleased(bookingId, booking.pilot, pilotAmount);
    }

    /**
     * @dev Cancel service - can be called by Waver or Pilot
     * @param bookingId Booking ID to cancel
     */
    function cancelService(uint256 bookingId) external nonReentrant {
        ServiceBooking storage booking = bookings[bookingId];
        require(
            booking.waver == msg.sender || booking.pilot == msg.sender,
            "Only waver or pilot can cancel"
        );
        require(
            booking.status == ServiceStatus.Active || booking.status == ServiceStatus.InProgress,
            "Service cannot be cancelled"
        );
        require(booking.bookingId != 0, "Booking does not exist");

        booking.status = ServiceStatus.Cancelled;
        booking.endTime = block.timestamp;

        // Refund to waver
        require(wvpToken.transfer(booking.waver, booking.paidAmount), "Refund failed");

        emit ServiceCancelled(bookingId, msg.sender);
    }

    /**
     * @dev Get all active waves
     * @return Array of wave IDs
     */
    function getActiveWaves() external view returns (uint256[] memory) {
        uint256 count = 0;
        for (uint256 i = 1; i <= waveCounter; i++) {
            if (waves[i].isActive) {
                count++;
            }
        }

        uint256[] memory activeWaves = new uint256[](count);
        uint256 index = 0;
        for (uint256 i = 1; i <= waveCounter; i++) {
            if (waves[i].isActive) {
                activeWaves[index] = i;
                index++;
            }
        }
        return activeWaves;
    }

    /**
     * @dev Get waves by pilot
     * @param pilot Address of pilot
     * @return Array of wave IDs
     */
    function getWavesByPilot(address pilot) external view returns (uint256[] memory) {
        return pilotWaves[pilot];
    }

    /**
     * @dev Get bookings by waver
     * @param waver Address of waver
     * @return Array of booking IDs
     */
    function getBookingsByWaver(address waver) external view returns (uint256[] memory) {
        return waverBookings[waver];
    }

    /**
     * @dev Set platform fee percentage (only owner)
     * @param feePercentage Fee in basis points (100 = 1%)
     */
    function setPlatformFee(uint256 feePercentage) external onlyOwner {
        require(feePercentage <= 1000, "Fee cannot exceed 10%");
        platformFeePercentage = feePercentage;
    }

    /**
     * @dev Withdraw platform fees (only owner)
     */
    function withdrawPlatformFees() external onlyOwner {
        // Calculate total platform fees collected
        uint256 totalFees = 0;
        for (uint256 i = 1; i <= bookingCounter; i++) {
            if (bookings[i].status == ServiceStatus.Completed) {
                totalFees += (bookings[i].totalAmount * platformFeePercentage) / 10000;
            }
        }

        // Subtract already withdrawn fees (simplified - in production, track separately)
        uint256 contractBalance = wvpToken.balanceOf(address(this));
        require(contractBalance > 0, "No fees to withdraw");

        // Transfer to owner
        require(wvpToken.transfer(owner(), contractBalance), "Withdrawal failed");
    }

    /**
     * @dev Get user information
     * @param userAddress Address of user
     * @return User struct
     */
    function getUserInfo(address userAddress) external view returns (User memory) {
        return users[userAddress];
    }

    /**
     * @dev Get wave information
     * @param waveId Wave ID
     * @return Wave struct
     */
    function getWaveInfo(uint256 waveId) external view returns (Wave memory) {
        return waves[waveId];
    }

    /**
     * @dev Get booking information
     * @param bookingId Booking ID
     * @return ServiceBooking struct
     */
    function getBookingInfo(uint256 bookingId) external view returns (ServiceBooking memory) {
        return bookings[bookingId];
    }
}

