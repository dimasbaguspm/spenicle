/** The welcome tour, after the wizard: four words, and the way to the dashboard. */
export const welcomePage = {
  items: [{ label: 'Home', to: '/dashboard' }, { label: 'Welcome' }] as const,
  title: 'Four words, then you are set',
  subtitle:
    'Everything here is a name you can change later: an account is where money sits, a category is what it was for, a payee is who it went to, and an entry is the record that ties them together.',
}
