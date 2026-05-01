class BookingModel {
  final String id;
  final String productId;
  final String productTitle;
  final String renterId;
  final String ownerId;
  final String startDate;
  final String endDate;
  final String status;
  final String createdAt;
  final int days;
  final double rentalAmount;
  final double deposit;
  final double totalAmount;
  final String? paymentId;
  final String? razorpayOrderId;
  final String? expiresAt;

  const BookingModel({
    required this.id,
    required this.productId,
    required this.productTitle,
    required this.renterId,
    required this.ownerId,
    required this.startDate,
    required this.endDate,
    required this.status,
    required this.createdAt,
    required this.days,
    required this.rentalAmount,
    required this.deposit,
    required this.totalAmount,
    this.paymentId,
    this.razorpayOrderId,
    this.expiresAt,
  });

  factory BookingModel.fromJson(Map<String, dynamic> json) {
    return BookingModel(
      id: json['id'] as String? ?? '',
      productId: json['product_id'] as String? ?? '',
      productTitle: json['product_title'] as String? ?? '',
      renterId: json['renter_id'] as String? ?? '',
      ownerId: json['owner_id'] as String? ?? '',
      startDate: json['start_date'] as String? ?? '',
      endDate: json['end_date'] as String? ?? '',
      status: json['status'] as String? ?? '',
      createdAt: json['created_at'] as String? ?? '',
      days: (json['days'] as num?)?.toInt() ?? 0,
      rentalAmount: (json['rental_amount'] as num?)?.toDouble() ?? 0,
      deposit: (json['deposit'] as num?)?.toDouble() ?? 0,
      totalAmount: (json['total_amount'] as num?)?.toDouble() ?? 0,
      paymentId: json['payment_id'] as String?,
      razorpayOrderId: json['razorpay_order_id'] as String?,
      expiresAt: json['expires_at'] as String?,
    );
  }

  bool get isPendingPayment => status == 'booking_created';
  bool get isPaid => status == 'payment_done';
  bool get isActive => status == 'active_rental';
  bool get isCompleted => status == 'completed' || status == 'returned';
  bool get isCancelled => status == 'cancelled' || status == 'expired';
}
