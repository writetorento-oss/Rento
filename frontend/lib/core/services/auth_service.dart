import 'dart:async';
import 'dart:convert';
import 'package:flutter/foundation.dart';
import 'package:http/http.dart' as http;
import 'package:shared_preferences/shared_preferences.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:google_sign_in/google_sign_in.dart';
import 'package:firebase_auth/firebase_auth.dart' as firebase_auth;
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
    // Configure your Web Client ID from Google Cloud Console
    // Visit: https://console.cloud.google.com/apis/credentials
    // Set YOUR_ACTUAL_GOOGLE_CLIENT_ID to your real Google Cloud Project Web Client ID
    clientId:
        '846540649841-q0jqimq11h23jknq3m2n46pb6rv2jmr8.apps.googleusercontent.com',
    scopes: ['email', 'profile'],
  );

  UserModel? _currentUser;
  UserModel? get currentUser => _currentUser;

  static const _timeout = Duration(seconds: 15);

  Future<void> init() async {
    if (kIsWeb) {
      try {
        final redirectUser = await _completeWebGoogleRedirectSignIn();
        if (redirectUser != null) {
          return;
        }
      } catch (e) {
        debugPrint('⚠️ Failed to complete Google redirect sign-in: $e');
      }
    }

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

      try {
        await refreshProfile();
      } catch (_) {
        // Keep cached user data available if profile refresh fails offline.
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
      final response = await http
          .post(
            url,
            headers: {'Content-Type': 'application/json'},
            body: jsonEncode({'email': email, 'password': password}),
          )
          .timeout(_timeout);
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
      final response = await http
          .post(
            url,
            headers: {'Content-Type': 'application/json'},
            body: jsonEncode({
              'email': email,
              'password': password,
              'name': name,
              'phone': phone ?? '',
            }),
          )
          .timeout(_timeout);
      debugPrint('📩 [AUTH RES] ${response.statusCode}');

      if (response.statusCode == 201) {
        final data = jsonDecode(response.body);
        await _saveSession(data['token'], data['user']);
        return _currentUser!;
      } else {
        final error =
            jsonDecode(response.body)['error'] ?? 'Registration failed';
        throw Exception(error);
      }
    } on TimeoutException {
      throw Exception('Connection timed out. Please check your internet.');
    }
  }

  Future<UserModel?> signInWithGoogle() async {
    try {
      if (kIsWeb) {
        final redirectUser = await _completeWebGoogleRedirectSignIn();
        if (redirectUser != null) {
          return redirectUser;
        }

        // Web: use Firebase Auth redirect to avoid popup blockers in embedded browsers.
        final googleProvider = firebase_auth.GoogleAuthProvider();
        googleProvider.addScope('email');
        googleProvider.addScope('profile');
        googleProvider.setCustomParameters({'prompt': 'select_account'});

        await firebase_auth.FirebaseAuth.instance
            .signInWithRedirect(googleProvider)
            .timeout(_timeout);
        return null;
      } else {
        // Mobile: use google_sign_in package (returns Google idToken natively)
        final GoogleSignInAccount? googleUser =
            await _googleSignIn.signIn().timeout(_timeout);
        if (googleUser == null) return null;

        final GoogleSignInAuthentication googleAuth =
            await googleUser.authentication;
        final String? idToken = googleAuth.idToken;
        if (idToken == null) throw Exception('Failed to get Google ID Token');

        final url = Uri.parse('${ApiConstants.baseUrl}/auth/google');
        debugPrint('🚀 [AUTH REQ] POST $url');
        final response = await http
            .post(
              url,
              headers: {'Content-Type': 'application/json'},
              body: jsonEncode({'idToken': idToken}),
            )
            .timeout(_timeout);
        debugPrint('📩 [AUTH RES] ${response.statusCode}');

        if (response.statusCode == 200) {
          final data = jsonDecode(response.body);
          await _saveSession(data['token'], data['user']);
          return _currentUser!;
        } else {
          final error =
              jsonDecode(response.body)['error'] ?? 'Google login failed';
          throw Exception(error);
        }
      }
    } on firebase_auth.FirebaseAuthException catch (e) {
      final errorMessage = e.message?.trim();
      switch (e.code) {
        case 'popup-closed-by-user':
        case 'cancelled-popup-request':
          return null;
        case 'popup-blocked':
          throw Exception(
            'Google Sign-In popup was blocked. Please allow popups and try again.',
          );
        case 'unauthorized-domain':
          throw Exception(
            'Google Sign-In is only configured for localhost in local development. Open the app on http://localhost:3001 and try again.',
          );
        default:
          if (errorMessage != null && errorMessage.isNotEmpty) {
            throw Exception(errorMessage);
          }
          throw Exception('Google Sign-In failed');
      }
    } catch (e) {
      if (e is TimeoutException) throw Exception('Google Sign-In timed out.');
      debugPrint('Google Sign-In Error: $e');
      rethrow;
    }
  }

  Future<String?> getToken() => _storage.read(key: 'jwt_token');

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
      await firebase_auth.FirebaseAuth.instance.signOut();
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

  Future<UserModel> refreshProfile() async {
    final response = await _api.getProfile();
    final userMap = response['user'] as Map<String, dynamic>;
    _currentUser = UserModel.fromJson(userMap);

    final prefs = await SharedPreferences.getInstance();
    await prefs.setString('user_data', jsonEncode(userMap));

    return _currentUser!;
  }

  Future<void> changePassword(
      String currentPassword, String newPassword) async {
    await _api.changePassword(currentPassword, newPassword);
  }

  Future<Map<String, dynamic>> getKycStatus() async {
    return await _api.getKycStatus();
  }

  Future<Map<String, dynamic>> uploadKyc(Map<String, dynamic> data,
      {String? imagePath}) async {
    return await _api.uploadKyc(data, imagePath: imagePath);
  }

  Future<UserModel?> _completeWebGoogleRedirectSignIn() async {
    final credential = await firebase_auth.FirebaseAuth.instance
        .getRedirectResult()
        .timeout(_timeout);
    final firebaseUser = credential.user;
    if (firebaseUser == null) {
      return null;
    }

    final idToken = await firebaseUser.getIdToken();
    if (idToken == null) {
      throw Exception('Failed to get Firebase ID token');
    }

    return _signInWithFirebaseToken(idToken);
  }

  Future<UserModel> _signInWithFirebaseToken(String idToken) async {
    final url = Uri.parse('${ApiConstants.baseUrl}/auth/firebase');
    debugPrint('🚀 [AUTH REQ] POST $url');
    final response = await http
        .post(
          url,
          headers: {'Content-Type': 'application/json'},
          body: jsonEncode({'idToken': idToken}),
        )
        .timeout(_timeout);
    debugPrint('📩 [AUTH RES] ${response.statusCode}');

    if (response.statusCode == 200) {
      final data = jsonDecode(response.body);
      await _saveSession(data['token'], data['user']);
      return _currentUser!;
    }

    final error = jsonDecode(response.body)['error'] ?? 'Google login failed';
    throw Exception(error);
  }
}
