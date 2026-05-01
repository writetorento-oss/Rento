class UserModel {
  final String uid;
  final String? displayName;
  final String? phone;
  final String? email;
  final double? rating;
  final int? totalRatings;
  final String kycStatus;

  const UserModel({
    required this.uid,
    this.displayName,
    this.phone,
    this.email,
    this.rating,
    this.totalRatings,
    this.kycStatus = 'not_submitted',
  });

  factory UserModel.fromJson(Map<String, dynamic> json) {
    return UserModel(
      uid: json['uid'] as String? ?? json['id'] as String? ?? '',
      displayName: json['display_name'] as String? ?? json['displayName'] as String?,
      phone: json['phone'] as String? ?? json['phone_number'] as String?,
      email: json['email'] as String?,
      rating: (json['rating'] as num?)?.toDouble(),
      totalRatings: (json['total_ratings'] as num?)?.toInt(),
      kycStatus: json['kyc_status'] as String? ?? 'not_submitted',
    );
  }

  String get displayNameOrPhone {
    if (displayName != null && displayName!.trim().isNotEmpty) return displayName!;
    if (phone != null && phone!.trim().isNotEmpty) return phone!;
    if (email != null && email!.trim().isNotEmpty) return email!;
    return 'User';
  }

  bool get isKycVerified => kycStatus == 'verified';
}
