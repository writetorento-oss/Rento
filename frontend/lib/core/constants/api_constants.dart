import 'package:flutter/foundation.dart';

/// Backend API endpoint constants.
/// Update [baseUrl] for production deployment.
class ApiConstants {
  ApiConstants._();

  // Update this to your Computer's local IP address for physical device testing
  static const String _localIp = '10.246.155.47'; // Real device IP
  static const String _emulatorIp = '10.0.2.2'; // Android Emulator IP
  static const String _devUrl = 'http://$_localIp:3000/api';
  static const String _prodUrl = 'https://rento-api.yourdomain.com/api';

  // Toggle this for production
  static const bool isProduction = false;

  static String get baseUrl {
    if (isProduction) return _prodUrl;
    
    // FORCING LOCALHOST FOR WEB/DESKTOP TESTING
    // If you are using a physical Android/iOS device, change this to:
    // return 'http://$_localIp:3000/api';
    
    if (kIsWeb) {
      return 'http://localhost:3000/api';
    }
    
    // Default for Windows/Web/Desktop
    return 'http://localhost:3000/api'; 
  }

  // Products
  static const String products = '/products';
  static const String myProducts = '/products/my';
  static String productById(String id) => '/products/$id';

  // Profile
  static const String profile = '/profile';
  static const String changePassword = '/profile/password';

  // Support
  static const String support = '/support';

  // Notifications
  static const String notifications = '/notifications';
  static const String markAllRead = '/notifications/read-all';
  static String markRead(String id) => '/notifications/$id/read';

  // Bookings
  static const String bookings = '/bookings';
  static const String myRentals = '/bookings/user';
  static const String myListingsBookings = '/bookings/owner';
  static String bookingDetails(String id) => '/bookings/$id/details';
  static String cancelBooking(String id) => '/bookings/$id/cancel';

  // Payments
  static const String createOrder = '/payments/create-order';
  static const String verifyPayment = '/payments/verify';
  static String paymentByBooking(String bookingId) => '/payments/$bookingId';

  // Handover / OTP
  static const String generateOtp = '/handover/generate-otp';
  static const String verifyOtp = '/handover/verify-otp';
  static const String resendOtp = '/handover/resend-otp';

  // Return
  static const String returnItem = '/return/return-item';
  static const String confirmReturn = '/return/confirm-return';
  static String returnStatus(String bookingId) => '/return/$bookingId';

  // Ratings
  static const String rateUser = '/ratings/rate-user';
  static String userRatings(String userId) => '/ratings/user/$userId';

  // KYC
  static const String uploadKyc = '/kyc/upload-id-proof';
  static const String kycStatus = '/kyc/status';

  // Chat
  static const String chatList = '/chat/list';
  static String chatConversation(String otherId) => '/chat/conversation/$otherId';
  static const String chatSend = '/chat/send';

  // Health
  static const String health = '/health';
}
