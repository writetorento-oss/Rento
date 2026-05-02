import 'dart:async';
import 'dart:convert';
import 'package:flutter/foundation.dart';
import 'package:http/http.dart' as http;
import 'package:shared_preferences/shared_preferences.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:google_sign_in/google_sign_in.dart';
import '../constants/api_constants.dart';
import 'api_service.dart';
import '../../models/user_model.dart';

class AuthService {
  static final AuthService _instance = AuthService._internal();
  factory AuthService() => _instance;
  AuthService._internal();

  final ApiService _api = ApiService();
  final _storage = const FlutterSecureStorage();
  final GoogleSignIn _googleSignIn = GoogleSignIn(
    // 🚩 TO-DO: Replace with your actual Web Client ID from Google Cloud Console
    // Visit: https://console.cloud.google.com/apis/credentials
    clientId: '628310996053-YOUR_CLIENT_ID.apps.googleusercontent.com', 
    scopes: ['email', 'profile'],
  );
  
  UserModel? _currentUser;
  UserModel? get currentUser => _currentUser;

  static const _timeout = Duration(seconds: 15);
  
  Future<void> init() async {
    final token = await _storage.read(key: 'jwt_token');
    if (token != null) {
      _api.setAuthToken(token);
      final prefs = await SharedPreferences.getInstance();
      final userDataStr = prefs.getString('user_data');
      if (userDataStr != null) {
        try {
          _currentUser = UserModel.fromJson(jsonDecode(userDataStr));
        } catch (_) {}
      }
    }
  }

  Future<UserModel> signInWithEmailAndPassword({
    required String email,
    required String password,
  }) async {
    final url = Uri.parse('${ApiConstants.baseUrl}/auth/login');
    debugPrint('🚀 [AUTH REQ] POST $url');
    try {
      final response = await http.post(
        url,
        headers: {'Content-Type': 'application/json'},
        body: jsonEncode({'email': email, 'password': password}),
      ).timeout(_timeout);
      debugPrint('📩 [AUTH RES] ${response.statusCode}');

      if (response.statusCode == 200) {
        final data = jsonDecode(response.body);
        await _saveSession(data['token'], data['user']);
        return _currentUser!;
      } else {
        final error = jsonDecode(response.body)['error'] ?? 'Login failed';
        throw Exception(error);
      }
    } on TimeoutException {
      throw Exception('Connection timed out. Please check your internet.');
    }
  }

  Future<UserModel> createUserWithEmailAndPassword({
    required String email,
    required String password,
    required String name,
    String? phone,
  }) async {
    final url = Uri.parse('${ApiConstants.baseUrl}/auth/register');
    debugPrint('🚀 [AUTH REQ] POST $url');
    try {
      final response = await http.post(
        url,
        headers: {'Content-Type': 'application/json'},
        body: jsonEncode({
          'email': email,
          'password': password,
          'name': name,
          'phone': phone ?? '',
        }),
      ).timeout(_timeout);
      debugPrint('📩 [AUTH RES] ${response.statusCode}');

      if (response.statusCode == 201) {
        final data = jsonDecode(response.body);
        await _saveSession(data['token'], data['user']);
        return _currentUser!;
      } else {
        final error = jsonDecode(response.body)['error'] ?? 'Registration failed';
        throw Exception(error);
      }
    } on TimeoutException {
      throw Exception('Connection timed out. Please check your internet.');
    }
  }

  Future<UserModel?> signInWithGoogle() async {
    try {
      final GoogleSignInAccount? googleUser = await _googleSignIn.signIn().timeout(_timeout);
      if (googleUser == null) return null;

      final GoogleSignInAuthentication googleAuth = await googleUser.authentication;
      final String? idToken = googleAuth.idToken;

      if (idToken == null) {
        throw Exception('Failed to get Google ID Token');
      }

      final url = Uri.parse('${ApiConstants.baseUrl}/auth/google');
      debugPrint('🚀 [AUTH REQ] POST $url');
      final response = await http.post(
        url,
        headers: {'Content-Type': 'application/json'},
        body: jsonEncode({'idToken': idToken}),
      ).timeout(_timeout);
      debugPrint('📩 [AUTH RES] ${response.statusCode}');

      if (response.statusCode == 200) {
        final data = jsonDecode(response.body);
        await _saveSession(data['token'], data['user']);
        return _currentUser!;
      } else {
        final error = jsonDecode(response.body)['error'] ?? 'Google login failed';
        throw Exception(error);
      }
    } catch (e) {
      if (e is TimeoutException) throw Exception('Google Sign-In timed out.');
      print('Google Sign-In Error: $e');
      rethrow;
    }
  }

  Future<void> _saveSession(String token, Map<String, dynamic> userData) async {
    _api.setAuthToken(token);
    _currentUser = UserModel.fromJson(userData);
    
    await _storage.write(key: 'jwt_token', value: token);
    
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString('user_data', jsonEncode(userData));
  }

  Future<void> signOut() async {
    _api.setAuthToken(null);
    _currentUser = null;
    
    await _storage.delete(key: 'jwt_token');
    
    final prefs = await SharedPreferences.getInstance();
    await prefs.remove('user_data');
    
    try {
      if (await _googleSignIn.isSignedIn()) {
        await _googleSignIn.signOut();
      }
    } catch (_) {}
  }

  Future<UserModel> updateProfile(Map<String, dynamic> data) async {
    final response = await _api.updateProfile(data);
    final userMap = response['user'];
    _currentUser = UserModel.fromJson(userMap);
    
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString('user_data', jsonEncode(userMap));
    
    return _currentUser!;
  }

  Future<void> changePassword(String currentPassword, String newPassword) async {
    await _api.changePassword(currentPassword, newPassword);
  }

  Future<Map<String, dynamic>> getKycStatus() async {
    return await _api.getKycStatus();
  }

  Future<Map<String, dynamic>> uploadKyc(Map<String, dynamic> data, {String? imagePath}) async {
    return await _api.uploadKyc(data, imagePath: imagePath);
  }
}
