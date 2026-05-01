import 'dart:convert';
import 'package:http/http.dart' as http;
import '../constants/api_constants.dart';

/// HTTP API service — wraps all backend calls.
/// Call [setAuthToken] after Firebase sign-in.
class ApiService {
  static final ApiService _instance = ApiService._internal();
  factory ApiService() => _instance;
  ApiService._internal();

  String? _authToken;

  void setAuthToken(String? token) => _authToken = token;

  Map<String, String> get _headers => {
    'Content-Type': 'application/json',
    'Accept': 'application/json',
    if (_authToken != null) 'Authorization': 'Bearer $_authToken',
  };

  Uri _uri(String path) => Uri.parse('${ApiConstants.baseUrl}$path');

  Future<Map<String, dynamic>> _handleResponse(http.Response res) async {
    final body = jsonDecode(res.body) as Map<String, dynamic>;
    if (res.statusCode >= 200 && res.statusCode < 300) return body;
    throw ApiException(
      message: body['error'] ?? body['message'] ?? 'Unknown error',
      code: body['code'] ?? 'UNKNOWN',
      statusCode: res.statusCode,
    );
  }

  // ── Products ──────────────────────────────────────────────────────────────

  Future<Map<String, dynamic>> getProducts({
    String? category,
    double? minPrice,
    double? maxPrice,
    int limit = 20,
    int offset = 0,
  }) async {
    final params = <String, String>{
      'limit': '$limit',
      'offset': '$offset',
      if (category != null && category.isNotEmpty && category != 'All') 'category': category.toLowerCase(),
      if (minPrice != null) 'min_price': '$minPrice',
      if (maxPrice != null) 'max_price': '$maxPrice',
    };
    final uri = Uri.parse('${ApiConstants.baseUrl}${ApiConstants.products}').replace(queryParameters: params);
    final res = await http.get(uri, headers: _headers);
    return _handleResponse(res);
  }

  Future<Map<String, dynamic>> getProduct(String id) async {
    final res = await http.get(_uri(ApiConstants.productById(id)), headers: _headers);
    return _handleResponse(res);
  }

  Future<Map<String, dynamic>> createProduct(Map<String, dynamic> data, {String? imagePath}) async {
    if (imagePath != null && imagePath.isNotEmpty) {
      final request = http.MultipartRequest('POST', _uri(ApiConstants.products));
      request.headers.addAll({
        'Accept': 'application/json',
        if (_authToken != null) 'Authorization': 'Bearer $_authToken',
      });
      data.forEach((key, value) {
        request.fields[key] = value.toString();
      });
      request.files.add(await http.MultipartFile.fromPath('images', imagePath));
      
      final streamedResponse = await request.send();
      final res = await http.Response.fromStream(streamedResponse);
      return _handleResponse(res);
    } else {
      final res = await http.post(_uri(ApiConstants.products), headers: _headers, body: jsonEncode(data));
      return _handleResponse(res);
    }
  }

  Future<Map<String, dynamic>> updateProduct(String id, Map<String, dynamic> data) async {
    final res = await http.put(_uri(ApiConstants.productById(id)), headers: _headers, body: jsonEncode(data));
    return _handleResponse(res);
  }

  Future<Map<String, dynamic>> deleteProduct(String id) async {
    final res = await http.delete(_uri(ApiConstants.productById(id)), headers: _headers);
    return _handleResponse(res);
  }

  // ── Bookings ──────────────────────────────────────────────────────────────

  Future<Map<String, dynamic>> createBooking(Map<String, dynamic> data) async {
    final res = await http.post(_uri(ApiConstants.bookings), headers: _headers, body: jsonEncode(data));
    return _handleResponse(res);
  }

  Future<Map<String, dynamic>> getUserBookings(String userId, {String? role, String? status}) async {
    final params = <String, String>{
      if (role != null) 'role': role,
      if (status != null) 'status': status,
    };
    final uri = Uri.parse('${ApiConstants.baseUrl}${ApiConstants.bookingsByUser(userId)}').replace(queryParameters: params);
    final res = await http.get(uri, headers: _headers);
    return _handleResponse(res);
  }

  Future<Map<String, dynamic>> getBookingDetails(String id) async {
    final res = await http.get(_uri(ApiConstants.bookingDetails(id)), headers: _headers);
    return _handleResponse(res);
  }

  Future<Map<String, dynamic>> cancelBooking(String id) async {
    final res = await http.put(_uri(ApiConstants.cancelBooking(id)), headers: _headers);
    return _handleResponse(res);
  }

  // ── Payments ──────────────────────────────────────────────────────────────

  Future<Map<String, dynamic>> createPaymentOrder(String bookingId) async {
    final res = await http.post(_uri(ApiConstants.createOrder), headers: _headers, body: jsonEncode({'booking_id': bookingId}));
    return _handleResponse(res);
  }

  Future<Map<String, dynamic>> verifyPayment(Map<String, dynamic> data) async {
    final res = await http.post(_uri(ApiConstants.verifyPayment), headers: _headers, body: jsonEncode(data));
    return _handleResponse(res);
  }

  Future<Map<String, dynamic>> getPaymentByBooking(String bookingId) async {
    final res = await http.get(_uri(ApiConstants.paymentByBooking(bookingId)), headers: _headers);
    return _handleResponse(res);
  }

  // ── Handover OTP ──────────────────────────────────────────────────────────

  Future<Map<String, dynamic>> generateOtp(String bookingId) async {
    final res = await http.post(_uri(ApiConstants.generateOtp), headers: _headers, body: jsonEncode({'booking_id': bookingId}));
    return _handleResponse(res);
  }

  Future<Map<String, dynamic>> verifyHandoverOtp(String bookingId, String otp) async {
    final res = await http.post(_uri(ApiConstants.verifyOtp), headers: _headers, body: jsonEncode({'booking_id': bookingId, 'otp': otp}));
    return _handleResponse(res);
  }

  // ── Return ────────────────────────────────────────────────────────────────

  Future<Map<String, dynamic>> returnItem(String bookingId, {List<String>? images}) async {
    final res = await http.post(_uri(ApiConstants.returnItem), headers: _headers, body: jsonEncode({'booking_id': bookingId, 'return_images': images ?? []}));
    return _handleResponse(res);
  }

  Future<Map<String, dynamic>> confirmReturn(Map<String, dynamic> data) async {
    final res = await http.post(_uri(ApiConstants.confirmReturn), headers: _headers, body: jsonEncode(data));
    return _handleResponse(res);
  }

  // ── Ratings ───────────────────────────────────────────────────────────────

  Future<Map<String, dynamic>> rateUser(Map<String, dynamic> data) async {
    final res = await http.post(_uri(ApiConstants.rateUser), headers: _headers, body: jsonEncode(data));
    return _handleResponse(res);
  }

  Future<Map<String, dynamic>> getUserRatings(String userId) async {
    final res = await http.get(_uri(ApiConstants.userRatings(userId)), headers: _headers);
    return _handleResponse(res);
  }

  // ── KYC ───────────────────────────────────────────────────────────────────

  Future<Map<String, dynamic>> getKycStatus() async {
    final res = await http.get(_uri(ApiConstants.kycStatus), headers: _headers);
    return _handleResponse(res);
  }

  Future<Map<String, dynamic>> uploadKyc(String base64Image, String idType) async {
    final res = await http.post(_uri(ApiConstants.uploadKyc), headers: _headers, body: jsonEncode({'id_proof_image': base64Image, 'id_type': idType}));
    return _handleResponse(res);
  }
}

class ApiException implements Exception {
  final String message;
  final String code;
  final int statusCode;
  ApiException({required this.message, required this.code, required this.statusCode});

  @override
  String toString() => 'ApiException[$statusCode/$code]: $message';
}
