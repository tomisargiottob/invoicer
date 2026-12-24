import { CuitAccount } from '../../store/CuitSlice';

const withoutDashes = (value: string) => value.replace(/-/g, '');

export const filterCuitAccounts = (accounts: CuitAccount[], search: string) => {
  const text = search.trim().toLowerCase();
  if (!text) return accounts;

  const digits = withoutDashes(text);
  return accounts.filter(({ fullname, cuit }) => (
    fullname.toLowerCase().includes(text) || (digits !== '' && withoutDashes(cuit).includes(digits))
  ));
};
