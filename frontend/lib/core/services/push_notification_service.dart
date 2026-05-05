import 'package:firebase_core/firebase_core.dart';
import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import '../../app.dart';
import 'api_service.dart';

class PushNotificationService {
  PushNotificationService._();
  static final PushNotificationService instance = PushNotificationService._();

  FirebaseMessaging? _fcm;
  final ApiService _api = ApiService();

  bool _initialized = false;

  Future<void> initialize() async {
    if (_initialized) return;
    // Skip silently if Firebase was never initialized (no config files)
    if (Firebase.apps.isEmpty) {
      if (kDebugMode) print('⚠️ PushNotificationService: Firebase not available, skipping.');
      return;
    }
    _fcm = FirebaseMessaging.instance;

    // 1. Request Permission (iOS/Android 13+)
    NotificationSettings settings = await _fcm!.requestPermission(
      alert: true,
      badge: true,
      sound: true,
    );

    if (settings.authorizationStatus == AuthorizationStatus.authorized) {
      if (kDebugMode) print('User granted permission');

      // 2. Get Token
      await _getTokenAndSave();

      // 3. Listen for Token refresh
      _fcm!.onTokenRefresh.listen((newToken) {
        _api.saveFcmToken(newToken);
      });

      // 4. Handle Foreground Messages
      FirebaseMessaging.onMessage.listen((RemoteMessage message) {
        if (kDebugMode) {
          print('Got a message whilst in the foreground!');
          print('Message data: ${message.data}');
        }

        if (message.notification != null) {
          final title = message.notification?.title ?? 'Notification';
          final body = message.notification?.body ?? '';

          // Show foreground SnackBar
          RentoApp.messengerKey.currentState?.showSnackBar(
            SnackBar(
              content: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(title, style: const TextStyle(fontWeight: FontWeight.bold, color: Colors.white)),
                  Text(body, style: const TextStyle(fontSize: 12, color: Colors.white70)),
                ],
              ),
              backgroundColor: const Color(0xFF2E2E2E),
              behavior: SnackBarBehavior.floating,
              action: SnackBarAction(
                label: 'View',
                onPressed: () => _handleNotificationClick(message),
                textColor: const Color(0xFFFF4E50),
              ),
            ),
          );
        }
      });

      // 5. Handle background clicks (App was in background but not terminated)
      FirebaseMessaging.onMessageOpenedApp.listen((RemoteMessage message) {
        _handleNotificationClick(message);
      });

      // 6. Handle terminated clicks
      RemoteMessage? initialMessage = await _fcm!.getInitialMessage();
      if (initialMessage != null) {
        _handleNotificationClick(initialMessage);
      }

      _initialized = true;
    }
  }

  Future<void> _getTokenAndSave() async {
    String? token = await _fcm!.getToken();
    if (token != null) {
      if (kDebugMode) print("FCM Token: $token");
      await _api.saveFcmToken(token);
    }
  }

  void _handleNotificationClick(RemoteMessage message) {
    if (kDebugMode) print('Notification clicked: ${message.data}');
    
    final type = message.data['type'];
    final navigator = RentoApp.navigatorKey.currentState;

    if (type == 'chat') {
      final otherUserId = message.data['sender_id'];
      if (otherUserId != null) {
        navigator?.pushNamed('/chat-detail', arguments: {
          'userId': otherUserId,
          'userName': 'User',
          'productId': message.data['product_id'] ?? '',
        });
      }
    } else if (type == 'booking') {
      final bookingId = message.data['booking_id'];
      if (bookingId != null) {
        navigator?.pushNamed('/orders'); // Navigate to orders list for now
      }
    } else if (type == 'payment') {
      navigator?.pushNamed('/orders');
    } else if (type == 'kyc') {
      navigator?.pushNamed('/profile');
    }
  }
}
