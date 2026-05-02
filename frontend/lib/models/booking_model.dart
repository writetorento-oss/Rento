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
  final String? paymentStatus;
  final String? orderId;
  final double? depositAmount;
  final double? commissionAmount;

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
    this.paymentStatus,
    this.orderId,
    this.depositAmount,
    this.commissionAmount,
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
      paymentStatus: json['paymentStatus'] as String?,
      orderId: json['orderId'] as String?,
      depositAmount: (json['depositAmount'] as num?)?.toDouble(),
      commissionAmount: (json['commissionAmount'] as num?)?.toDouble(),
    );
  }

  bool get isPendingPayment => status == 'pending';
  bool get isPaid => status == 'paid';
  bool get isActive => status == 'active';
  bool get isCompleted => status == 'completed';
  bool get isCancelled => status == 'cancelled';
}
