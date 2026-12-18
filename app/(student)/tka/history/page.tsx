import { redirect } from 'next/navigation';

// Riwayat moved into the Try Out menu
export default function TryoutHistoryRedirect() {
  redirect('/tryout?tab=riwayat');
}
