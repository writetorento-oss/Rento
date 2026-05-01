import 'dart:convert';
import 'package:http/http.dart' as http;
import 'package:shared_preferences/shared_preferences.dart';
import '../constants/api_constants.dart';
import 'api_service.dart';
import '../../models/user_model.dart';

class AuthService {
  static final AuthService _instance = AuthService._internal();
  factory AuthService() => _instance;
  AuthService._internal();

  final ApiService _api = ApiService();
  
  UserModel? _currentUser;
  UserModel? get currentUser => _currentUser;

  // Since we don't have streams natively like Firebase, 
  // we will rely on AuthProvider to notify listeners.
  
  Future<void> init() async {
    final prefs = await SharedPreferences.getInstance();
    final token = prefs.getString('jwt_token');
    if (token != null) {
      _api.setAuthToken(token);
      // Ideally fetch user profile here from backend, but for now we'll 
      // construct a basic user if needed or just leave currentUser null until login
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
    final response = await http.post(
      url,
      headers: {'Content-Type': 'application/json'},
      body: jsonEncode({'email': email, 'password': password}),
    );

    if (response.statusCode == 200) {
      final data = jsonDecode(response.body);
      await _saveSession(data['token'], data['user']);
      return _currentUser!;
    } else {
      final error = jsonDecode(response.body)['error'] ?? 'Login failed';
      throw Exception(error);
    }
  }

  Future<UserModel> createUserWithEmailAndPassword({
    required String email,
    required String password,
    required String name,
    String? phone,
  }) async {
    final url = Uri.parse('${ApiConstants.baseUrl}/auth/register');
    final response = await http.post(
      url,
      headers: {'Content-Type': 'application/json'},
      body: jsonEncode({
        'email': email,
        'password': password,
        'name': name,
        'phone': phone ?? '',
      }),
    );

    if (response.statusCode == 201) {
      final data = jsonDecode(response.body);
      await _saveSession(data['token'], data['user']);
      return _currentUser!;
    } else {
      final error = jsonDecode(response.body)['error'] ?? 'Registration failed';
      throw Exception(error);
    }
  }

  Future<UserModel?> signInWithGoogle() async {
    // Google Sign-In is disabled temporarily post-migration.
    throw Exception('Google Sign-In is temporarily disabled.');
  }

  Future<void> _saveSession(String token, Map<String, dynamic> userData) async {
    _api.setAuthToken(token);
    _currentUser = UserModel.fromJson(userData);
    
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString('jwt_token', token);
    await prefs.setString('user_data', jsonEncode(userData));
  }

  Future<void> signOut() async {
    _api.setAuthToken(null);
    _currentUser = null;
    
    final prefs = await SharedPreferences.getInstance();
    await prefs.remove('jwt_token');
    await prefs.remove('user_data');
  }
}
