import 'dart:io';
import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';
import 'package:provider/provider.dart';
import '../../core/constants/app_colors.dart';
import '../../core/constants/app_strings.dart';
import '../../providers/auth_provider.dart';
import '../../widgets/rento_button.dart';

class KycScreen extends StatefulWidget {
  const KycScreen({super.key});

  @override
  State<KycScreen> createState() => _KycScreenState();
}

class _KycScreenState extends State<KycScreen> {
  final _formKey = GlobalKey<FormState>();
  final _idNumberController = TextEditingController();
  final _fullNameController = TextEditingController();
  String? _selectedIdType;
  XFile? _selectedImage;
  final ImagePicker _picker = ImagePicker();

  final List<String> _idTypes = ['Aadhar Card', 'PAN Card', 'Driving License', 'Passport'];

  @override
  void dispose() {
    _idNumberController.dispose();
    _fullNameController.dispose();
    super.dispose();
  }

  Future<void> _pickImage() async {
    final XFile? image = await _picker.pickImage(source: ImageSource.gallery, imageQuality: 70);
    if (image != null) {
      setState(() => _selectedImage = image);
    }
  }

  Future<void> _submitKyc() async {
    if (_selectedImage == null) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Please upload an ID proof image'), backgroundColor: AppColors.error),
      );
      return;
    }
    if (!_formKey.currentState!.validate()) return;

    final auth = context.read<AuthProvider>();
    final success = await auth.uploadKyc({
      'id_type': _selectedIdType,
      'id_number': _idNumberController.text.trim(),
      'full_name': _fullNameController.text.trim(),
    }, imagePath: _selectedImage!.path);

    if (mounted) {
      if (success) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('KYC documents submitted for review'), backgroundColor: AppColors.success),
        );
        Navigator.pop(context);
      } else {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(auth.error ?? 'Upload failed'), backgroundColor: AppColors.error),
        );
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final user = context.watch<AuthProvider>().userModel;
    final isLoading = context.watch<AuthProvider>().isLoading;

    // If already verified or pending, show status instead of form
    if (user?.kycStatus == 'verified' || user?.kycStatus == 'pending') {
      return _buildStatusView(user!.kycStatus);
    }

    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: AppBar(title: const Text('Identity Verification')),
      body: SingleChildScrollView(
        padding: const EdgeInsets.all(20),
        child: Form(
          key: _formKey,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text('Trust & Safety', style: theme.textTheme.headlineSmall),
              const SizedBox(height: 8),
              Text(
                'Complete your KYC to unlock higher rental limits and build trust with owners.',
                style: theme.textTheme.bodyMedium?.copyWith(color: AppColors.textSecondary),
              ),
              const SizedBox(height: 28),
              
              // ID Image Picker
              GestureDetector(
                onTap: _pickImage,
                child: Container(
                  height: 200,
                  width: double.infinity,
                  decoration: BoxDecoration(
                    color: AppColors.surface,
                    borderRadius: BorderRadius.circular(16),
                    border: Border.all(color: AppColors.border),
                    image: _selectedImage != null
                        ? DecorationImage(image: FileImage(File(_selectedImage!.path)), fit: BoxFit.cover)
                        : null,
                  ),
                  child: _selectedImage == null
                      ? Column(
                          mainAxisAlignment: MainAxisAlignment.center,
                          children: [
                            const Icon(Icons.add_a_photo_outlined, size: 40, color: AppColors.accent),
                            const SizedBox(height: 12),
                            Text('Upload ID Proof', style: theme.textTheme.titleMedium),
                            const SizedBox(height: 4),
                            Text('JPEG or PNG, max 5MB', style: theme.textTheme.bodySmall),
                          ],
                        )
                      : null,
                ),
              ),
              const SizedBox(height: 24),

              // ID Type
              DropdownButtonFormField<String>(
                value: _selectedIdType,
                decoration: InputDecoration(
                  labelText: 'Select ID Type',
                  filled: true,
                  fillColor: AppColors.surface,
                  border: OutlineInputBorder(borderRadius: BorderRadius.circular(12), borderSide: BorderSide.none),
                ),
                items: _idTypes.map((t) => DropdownMenuItem(value: t, child: Text(t))).toList(),
                onChanged: (v) => setState(() => _selectedIdType = v),
                validator: (v) => v == null ? 'Please select ID type' : null,
              ),
              const SizedBox(height: 16),

              // ID Number
              TextFormField(
                controller: _idNumberController,
                decoration: InputDecoration(
                  labelText: 'ID Number',
                  filled: true,
                  fillColor: AppColors.surface,
                  border: OutlineInputBorder(borderRadius: BorderRadius.circular(12), borderSide: BorderSide.none),
                ),
                validator: (v) => v!.isEmpty ? 'Please enter ID number' : null,
              ),
              const SizedBox(height: 16),

              // Full Name
              TextFormField(
                controller: _fullNameController,
                decoration: InputDecoration(
                  labelText: 'Full Name (as per ID)',
                  filled: true,
                  fillColor: AppColors.surface,
                  border: OutlineInputBorder(borderRadius: BorderRadius.circular(12), borderSide: BorderSide.none),
                ),
                validator: (v) => v!.isEmpty ? 'Please enter your full name' : null,
              ),
              const SizedBox(height: 32),

              RentoButton(
                label: 'Submit for Verification',
                onPressed: _submitKyc,
                isLoading: isLoading,
                icon: Icons.verified_user_outlined,
              ),
              const SizedBox(height: 20),
              const Center(
                child: Text(
                  'Your data is encrypted and used only for verification.',
                  style: TextStyle(color: AppColors.textSecondary, fontSize: 12),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildStatusView(String status) {
    final isVerified = status == 'verified';
    return Scaffold(
      appBar: AppBar(title: const Text('KYC Status')),
      body: Center(
        child: Padding(
          padding: const EdgeInsets.all(40.0),
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Icon(
                isVerified ? Icons.verified : Icons.hourglass_empty,
                size: 80,
                color: isVerified ? AppColors.success : AppColors.warning,
              ),
              const SizedBox(height: 24),
              Text(
                isVerified ? 'Verification Complete!' : 'Verification in Progress',
                style: Theme.of(context).textTheme.headlineSmall,
                textAlign: TextAlign.center,
              ),
              const SizedBox(height: 12),
              Text(
                isVerified
                    ? 'Your identity has been verified. You now have full access to all platform features.'
                    : 'We are reviewing your documents. This usually takes 12-24 hours.',
                textAlign: TextAlign.center,
                style: const TextStyle(color: AppColors.textSecondary),
              ),
              const SizedBox(height: 40),
              SizedBox(
                width: 200,
                child: OutlinedButton(
                  onPressed: () => Navigator.pop(context),
                  child: const Text('Go Back'),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
