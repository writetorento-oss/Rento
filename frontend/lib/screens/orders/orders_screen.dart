import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../core/constants/app_colors.dart';
import '../../core/constants/app_strings.dart';
import '../../core/utils/currency_utils.dart';
import '../../core/utils/date_utils.dart';
import '../../models/booking_model.dart';
import '../../providers/auth_provider.dart';
import '../../providers/booking_provider.dart';
import '../../widgets/booking_status_chip.dart';
import '../../widgets/rento_card.dart';

class OrdersScreen extends StatefulWidget {
  final int initialTab;
  const OrdersScreen({super.key, this.initialTab = 0});

  @override
  State<OrdersScreen> createState() => _OrdersScreenState();
}

class _OrdersScreenState extends State<OrdersScreen> with SingleTickerProviderStateMixin {
  late TabController _tabCtrl;

  @override
  void initState() {
    super.initState();
    _tabCtrl = TabController(length: 2, vsync: this, initialIndex: widget.initialTab);
    WidgetsBinding.instance.addPostFrameCallback((_) {
      final p = context.read<BookingProvider>();
      p.loadUserBookings();
      p.loadOwnerBookings(); // Load both to populate tabs
    });
  }

  @override
  void dispose() {
    _tabCtrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: AppBar(
        title: const Text(AppStrings.myRentals),
        bottom: TabBar(
          controller: _tabCtrl,
          tabs: const [Tab(text: AppStrings.asRenter), Tab(text: AppStrings.asOwner)],
        ),
      ),
      body: Consumer<BookingProvider>(
        builder: (_, provider, __) {
          if (provider.isLoading) {
            return const Center(child: CircularProgressIndicator(color: AppColors.accent));
          }
          if (provider.error != null) {
            return Center(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Text(provider.error!, style: const TextStyle(color: AppColors.textSecondary)),
                  const SizedBox(height: 12),
                  TextButton(
                    onPressed: () {
                      provider.loadUserBookings();
                      provider.loadOwnerBookings();
                    },
                    child: const Text(AppStrings.tryAgain),
                  ),
                ],
              ),
            );
          }
          return TabBarView(
            controller: _tabCtrl,
            children: [
              _BookingList(bookings: provider.rentals, emptyLabel: AppStrings.noBookingsYet),
              _BookingList(bookings: provider.listings, emptyLabel: 'No listings booked yet'),
            ],
          );
        },
      ),
    );
  }
}

class _BookingList extends StatelessWidget {
  final List<BookingModel> bookings;
  final String emptyLabel;

  const _BookingList({required this.bookings, required this.emptyLabel});

  @override
  Widget build(BuildContext context) {
    if (bookings.isEmpty) {
      return Center(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Icon(Icons.receipt_long_outlined, color: AppColors.textSecondary, size: 48),
            const SizedBox(height: 12),
            Text(emptyLabel, style: const TextStyle(color: AppColors.textSecondary)),
          ],
        ),
      );
    }
    return ListView.separated(
      padding: const EdgeInsets.all(16),
      itemCount: bookings.length,
      separatorBuilder: (_, __) => const SizedBox(height: 12),
      itemBuilder: (ctx, i) => _BookingCard(booking: bookings[i]),
    );
  }
}

class _BookingCard extends StatelessWidget {
  final BookingModel booking;

  const _BookingCard({required this.booking});

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final startDate = RentoDateUtils.parse(booking.startDate);
    final endDate = RentoDateUtils.parse(booking.endDate);

    return RentoCard(
      onTap: () => Navigator.pushNamed(context, '/booking-detail', arguments: booking),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(
                child: Text(booking.productTitle, style: theme.textTheme.titleLarge, maxLines: 1, overflow: TextOverflow.ellipsis),
              ),
              const SizedBox(width: 8),
              BookingStatusChip(status: booking.status),
            ],
          ),
          const SizedBox(height: 8),
          Row(
            children: [
              const Icon(Icons.calendar_today_outlined, size: 13, color: AppColors.textSecondary),
              const SizedBox(width: 4),
              Text(
                startDate != null && endDate != null
                    ? '${RentoDateUtils.display(startDate)} → ${RentoDateUtils.display(endDate)}'
                    : '—',
                style: theme.textTheme.bodySmall,
              ),
            ],
          ),
          const SizedBox(height: 8),
          Row(
            children: [
              _infoChip(Icons.access_time_outlined, '${booking.days} ${AppStrings.days}'),
              const SizedBox(width: 12),
              _infoChip(Icons.currency_rupee, CurrencyUtils.format(booking.totalAmount), accent: true),
            ],
          ),
          if (booking.isPendingPayment) ...[
            const SizedBox(height: 12),
            const Divider(height: 1),
            const SizedBox(height: 12),
            Row(
              children: [
                const Icon(Icons.info_outline, size: 13, color: AppColors.warning),
                const SizedBox(width: 4),
                Text('Payment pending', style: const TextStyle(color: AppColors.warning, fontSize: 12, fontWeight: FontWeight.w500)),
                const Spacer(),
                TextButton(
                  onPressed: () => Navigator.pushNamed(context, '/payment', arguments: booking),
                  style: TextButton.styleFrom(
                    padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 4),
                    minimumSize: Size.zero,
                    tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                  ),
                  child: const Text(AppStrings.proceedToPayment),
                ),
              ],
            ),
          ],
        ],
      ),
    );
  }

  Widget _infoChip(IconData icon, String label, {bool accent = false}) {
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Icon(icon, size: 12, color: accent ? AppColors.accent : AppColors.textSecondary),
        const SizedBox(width: 3),
        Text(label, style: TextStyle(
          color: accent ? AppColors.accent : AppColors.textSecondary,
          fontSize: 12,
          fontWeight: FontWeight.w500,
        )),
      ],
    );
  }
}
