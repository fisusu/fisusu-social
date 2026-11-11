import { redirect } from 'next/navigation';

/** The old waiting-list page. Starting a circle is now creating an account, so old links land there. */
export default function Start() {
  redirect('/admin/sign-up');
}
