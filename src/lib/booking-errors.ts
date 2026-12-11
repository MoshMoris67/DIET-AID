const MESSAGES: Record<string, string> = {
  slot_taken: 'Sorry, that time has just been taken. Please choose another slot.',
  assessment_required: 'Please complete your nutrition assessment before booking.',
  nutritionist_unavailable: 'This nutritionist is not currently available for booking.',
  mode_not_offered: 'This nutritionist does not offer that consultation type.',
  service_unavailable: 'That service is not available.',
  phone_required: 'Please enter a phone number for the telephone consultation.',
  location_required: 'Please enter or choose a meeting location for the physical consultation.',
  hold_expired: 'Your reserved slot expired. Please book again.',
  nothing_due: 'Nothing is due on this booking.',
  not_payable: 'This booking cannot be paid right now.',
  not_cancellable: 'This appointment can no longer be cancelled.',
  not_reschedulable: 'This appointment can no longer be rescheduled.',
  too_many_holds: 'You already have 3 unpaid reservations. Pay for or release one before reserving another.',
  package_not_active: 'This package is not active (it may be unpaid, expired or completed).',
  package_expired: 'That date is after your package expires. Please choose an earlier date.',
  package_exhausted: 'All sessions in this package are already booked or used.',
  package_unavailable: 'That package is not available.',
  cancellation_window_closed: 'Changes are only free of charge at least 24 hours before the appointment. Please contact Diet Aid support.',
};
export function friendlyBookingError(message: string | undefined): string {
  const key = Object.keys(MESSAGES).find((k) => message?.includes(k));
  return key ? MESSAGES[key]! : 'Something went wrong. Please try again.';
}
