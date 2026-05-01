/// Backend API endpoint constants.
/// Update [baseUrl] for production deployment.
class ApiConstants {
  ApiConstants._();

  static const String baseUrl = 'http://10.221.115.47:3000/api'; // Physical device over local network
  // static const String baseUrl = 'http://localhost:3000/api'; // iOS sim / web
  // static const String baseUrl = 'https://your-prod-url.com/api'; // Production

  // Products
  static const String products = '/products';
  static String productById(String id) => '/products/$id';

  // Bookings
  static const String bookings = '/bookings';
  static String bookingsByUser(String uid) => '/bookings/$uid';
  static String bookingDetails(String id) => '/bookings/$id/details';
  static String cancelBooking(String id) => '/bookings/$id/cancel';

  // Payments
  static const String createOrder = '/payments/create-order';
  static const String verifyPayment = '/payments/verify-payment';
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

  // Health
  static const String health = '/health';
}
