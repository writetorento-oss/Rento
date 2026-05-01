class ProductModel {
  final String id;
  final String title;
  final String description;
  final String category;
  final String ownerId;
  final double pricePerDay;
  final double deposit;
  final List<String> images;
  final String status;
  final String createdAt;
  final String? updatedAt;

  const ProductModel({
    required this.id,
    required this.title,
    required this.description,
    required this.category,
    required this.ownerId,
    required this.pricePerDay,
    required this.deposit,
    required this.images,
    required this.status,
    required this.createdAt,
    this.updatedAt,
  });

  factory ProductModel.fromJson(Map<String, dynamic> json) {
    return ProductModel(
      id: json['id'] as String? ?? '',
      title: json['title'] as String? ?? '',
      description: json['description'] as String? ?? '',
      category: json['category'] as String? ?? '',
      ownerId: json['owner_id'] as String? ?? '',
      pricePerDay: (json['price_per_day'] as num?)?.toDouble() ?? 0,
      deposit: (json['deposit'] as num?)?.toDouble() ?? 0,
      images: (json['images'] as List<dynamic>?)?.cast<String>() ?? [],
      status: json['status'] as String? ?? 'available',
      createdAt: json['created_at'] as String? ?? '',
      updatedAt: json['updated_at'] as String?,
    );
  }

  Map<String, dynamic> toJson() => {
    'title': title,
    'description': description,
    'category': category,
    'price_per_day': pricePerDay,
    'deposit': deposit,
    'images': images,
    'status': status,
  };

  bool get isAvailable => status == 'available';

  String get thumbnailUrl => images.isNotEmpty ? images.first : '';

  ProductModel copyWith({
    String? id, String? title, String? description, String? category,
    String? ownerId, double? pricePerDay, double? deposit,
    List<String>? images, String? status,
  }) {
    return ProductModel(
      id: id ?? this.id, title: title ?? this.title,
      description: description ?? this.description, category: category ?? this.category,
      ownerId: ownerId ?? this.ownerId, pricePerDay: pricePerDay ?? this.pricePerDay,
      deposit: deposit ?? this.deposit, images: images ?? this.images,
      status: status ?? this.status, createdAt: createdAt, updatedAt: updatedAt,
    );
  }
}
