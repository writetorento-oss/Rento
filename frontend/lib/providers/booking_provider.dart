import 'package:flutter/material.dart';
import '../core/services/api_service.dart';
import '../models/booking_model.dart';

class BookingProvider extends ChangeNotifier {
  final ApiService _api = ApiService();

  List<BookingModel> _bookings = [];
  BookingModel? _currentBooking;
  bool _isLoading = false;
  String? _error;

  List<BookingModel> get bookings => _bookings;
  BookingModel? get currentBooking => _currentBooking;
  bool get isLoading => _isLoading;
  String? get error => _error;

  List<BookingModel> bookingsAsRenter(String uid) =>
      _bookings.where((b) => b.renterId == uid).toList();

  List<BookingModel> bookingsAsOwner(String uid) =>
      _bookings.where((b) => b.ownerId == uid).toList();

  Future<void> loadUserBookings(String userId) async {
    _setLoading(true);
    _error = null;
    try {
      final res = await _api.getUserBookings(userId);
      final list = (res['data']?['bookings'] as List<dynamic>? ?? [])
          .map((e) => BookingModel.fromJson(e as Map<String, dynamic>))
          .toList();
      _bookings = list;
    } on ApiException catch (e) {
      _error = e.message;
    } catch (_) {
      _error = 'Failed to load bookings';
    } finally {
      _setLoading(false);
    }
  }

  Future<BookingModel?> createBooking({
    required String productId,
    required DateTime startDate,
    required DateTime endDate,
  }) async {
    _setLoading(true);
    _error = null;
    try {
      final res = await _api.createBooking({
        'product_id': productId,
        'start_date': startDate.toUtc().toIso8601String(),
        'end_date': endDate.toUtc().toIso8601String(),
      });
      final booking = BookingModel.fromJson(res['data']['booking'] as Map<String, dynamic>);
      _currentBooking = booking;
      _bookings.insert(0, booking);
      return booking;
    } on ApiException catch (e) {
      _error = e.message;
      return null;
    } catch (_) {
      _error = 'Failed to create booking';
      return null;
    } finally {
      _setLoading(false);
    }
  }

  Future<bool> cancelBooking(String bookingId) async {
    _setLoading(true);
    _error = null;
    try {
      await _api.cancelBooking(bookingId);
      _bookings = _bookings.map((b) {
        if (b.id == bookingId) return BookingModel.fromJson({...b.toMinJson(), 'status': 'cancelled'});
        return b;
      }).toList();
      return true;
    } on ApiException catch (e) {
      _error = e.message;
      return false;
    } catch (_) {
      _error = 'Failed to cancel booking';
      return false;
    } finally {
      _setLoading(false);
    }
  }

  void setCurrentBooking(BookingModel booking) {
    _currentBooking = booking;
    notifyListeners();
  }

  void _setLoading(bool v) { _isLoading = v; notifyListeners(); }
  void clearError() { _error = null; notifyListeners(); }
}

extension _BookingExt on BookingModel {
  Map<String, dynamic> toMinJson() => {
    'id': id, 'product_id': productId, 'product_title': productTitle,
    'renter_id': renterId, 'owner_id': ownerId,
    'start_date': startDate, 'end_date': endDate,
    'status': status, 'created_at': createdAt,
    'days': days, 'rental_amount': rentalAmount,
    'deposit': deposit, 'total_amount': totalAmount,
    if (paymentId != null) 'payment_id': paymentId,
    if (razorpayOrderId != null) 'razorpay_order_id': razorpayOrderId,
  };
}
