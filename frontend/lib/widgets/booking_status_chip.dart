import 'package:flutter/material.dart';
import '../core/constants/app_colors.dart';
import '../core/constants/app_strings.dart';

class BookingStatusChip extends StatelessWidget {
  final String status;

  const BookingStatusChip({super.key, required this.status});

  @override
  Widget build(BuildContext context) {
    final config = _statusConfig(status);
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
      decoration: BoxDecoration(
        color: config.bgColor,
        borderRadius: BorderRadius.circular(6),
      ),
      child: Text(
        config.label,
        style: TextStyle(
          color: config.textColor,
          fontSize: 11,
          fontWeight: FontWeight.w600,
          letterSpacing: 0.3,
        ),
      ),
    );
  }

  _StatusConfig _statusConfig(String status) {
    switch (status) {
      case 'booking_created':
        return _StatusConfig(AppStrings.statusBookingCreated, AppColors.warningSubtle, AppColors.warning);
      case 'payment_done':
        return _StatusConfig(AppStrings.statusPaymentDone, AppColors.infoSubtle, AppColors.info);
      case 'ready_for_pickup':
        return _StatusConfig(AppStrings.statusReadyForPickup, AppColors.infoSubtle, AppColors.info);
      case 'active_rental':
        return _StatusConfig(AppStrings.statusActiveRental, AppColors.successSubtle, AppColors.success);
      case 'return_pending':
        return _StatusConfig(AppStrings.statusReturnPending, AppColors.warningSubtle, AppColors.warning);
      case 'returned':
        return _StatusConfig(AppStrings.statusReturned, AppColors.successSubtle, AppColors.success);
      case 'completed':
        return _StatusConfig(AppStrings.statusCompleted, AppColors.successSubtle, AppColors.success);
      case 'cancelled':
        return _StatusConfig(AppStrings.statusCancelled, AppColors.errorSubtle, AppColors.error);
      case 'expired':
        return _StatusConfig(AppStrings.statusExpired, const Color(0x1A52525B), AppColors.textSecondary);
      default:
        return _StatusConfig(status, AppColors.accentSubtle, AppColors.accent);
    }
  }
}

class _StatusConfig {
  final String label;
  final Color bgColor;
  final Color textColor;
  const _StatusConfig(this.label, this.bgColor, this.textColor);
}
