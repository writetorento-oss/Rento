import 'package:flutter/material.dart';
import '../core/services/api_service.dart';
import '../models/product_model.dart';

class ProductProvider extends ChangeNotifier {
  final ApiService _api = ApiService();

  // Two-state filter: maintain original data separately
  List<ProductModel> _allProducts =
      []; // Original data - never modified by filter
  List<ProductModel> _filteredProducts = []; // Display data - filtered view
  ProductModel? _selectedProduct;
  bool _isLoading = false;
  bool _isLoadingMore = false;
  String? _error;
  String _selectedCategory = 'All';
  int _offset = 0;
  bool _hasMore = true;
  static const int _limit = 20;

  // Return filtered products for display
  List<ProductModel> get products => _filteredProducts;
  // Getter for all products (original)
  List<ProductModel> get allProducts => _allProducts;
  ProductModel? get selectedProduct => _selectedProduct;
  bool get isLoading => _isLoading;
  bool get isLoadingMore => _isLoadingMore;
  String? get error => _error;
  String get selectedCategory => _selectedCategory;
  bool get hasMore => _hasMore;

  // Apply category filter to display
  void _applyFilter() {
    final search = _selectedCategory.toLowerCase();
    if (search == 'all') {
      _filteredProducts = List.from(_allProducts);
    } else {
      _filteredProducts = _allProducts
          .where((p) => p.category.toLowerCase() == search)
          .toList();
    }
    notifyListeners();
  }

  Future<void> loadProducts({bool refresh = false}) async {
    if (refresh) {
      _offset = 0;
      _hasMore = true;
      _allProducts = [];
      _filteredProducts = [];
    }
    if (!_hasMore && !refresh) return;
    if (_isLoading || _isLoadingMore) return;

    if (_offset == 0) {
      _isLoading = true;
    } else {
      _isLoadingMore = true;
    }
    _error = null;
    notifyListeners();

    try {
      // Always fetch ALL products, filter locally
      final res = await _api.getProducts(
        category: null, // Get all products, filter locally
        limit: _limit,
        offset: _offset,
      );
      final list = (res['products'] as List<dynamic>? ?? [])
          .map((e) => ProductModel.fromJson(e as Map<String, dynamic>))
          .toList();
      if (refresh) {
        _allProducts = list;
      } else {
        _allProducts.addAll(list);
      }
      // Apply filter to display
      _applyFilter();
      _hasMore = list.length == _limit;
      _offset += list.length;
    } on ApiException catch (e) {
      _error = e.message;
    } catch (_) {
      _error = 'Failed to load products';
    } finally {
      _isLoading = false;
      _isLoadingMore = false;
      notifyListeners();
    }
  }

  Future<void> loadProduct(String id) async {
    _isLoading = true;
    _error = null;
    notifyListeners();
    try {
      final res = await _api.getProduct(id);
      final data = res['product'] as Map<String, dynamic>? ?? res['data'] as Map<String, dynamic>? ?? res;
      _selectedProduct = ProductModel.fromJson(data);
    } on ApiException catch (e) {
      _error = e.message;
    } catch (_) {
      _error = 'Failed to load product';
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }

  Future<ProductModel?> createProduct(Map<String, dynamic> data,
      {String? imagePath}) async {
    _isLoading = true;
    _error = null;
    notifyListeners();
    try {
      final res = await _api.createProduct(data, imagePath: imagePath);
      final product =
          ProductModel.fromJson(res['product'] as Map<String, dynamic>);
      _allProducts.insert(0, product);
      _applyFilter();
      return product;
    } on ApiException catch (e) {
      _error = e.message;
      return null;
    } catch (_) {
      _error = 'Failed to create product';
      return null;
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }

  List<ProductModel> _myProducts = [];
  List<ProductModel> get myProducts => _myProducts;

  Future<void> loadMyProducts() async {
    _isLoading = true;
    _error = null;
    notifyListeners();
    try {
      final res = await _api.getMyProducts();
      _myProducts = (res['products'] as List<dynamic>? ?? [])
          .map((e) => ProductModel.fromJson(e as Map<String, dynamic>))
          .toList();
    } on ApiException catch (e) {
      _error = e.message;
    } catch (_) {
      _error = 'Failed to load your products';
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }

  Future<bool> deleteProduct(String id) async {
    _isLoading = true;
    _error = null;
    notifyListeners();
    try {
      await _api.deleteProduct(id);
      _allProducts.removeWhere((p) => p.id == id);
      _myProducts.removeWhere((p) => p.id == id);
      _applyFilter();
      return true;
    } on ApiException catch (e) {
      _error = e.message;
      return false;
    } catch (_) {
      _error = 'Failed to delete product';
      return false;
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }

  void setCategory(String category) {
    if (_selectedCategory == category) return;
    _selectedCategory = category;
    // Filter from ALL original data, not just filtered data
    _applyFilter();
  }

  void clearSelected() => _selectedProduct = null;
  void clearError() {
    _error = null;
    notifyListeners();
  }
}
