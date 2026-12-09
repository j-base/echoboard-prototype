// A narrow column breaks the address after its "@" rather than between two letters of the domain.
export function EmailAddress({ address }: { address: string }) {
  const at = address.lastIndexOf("@");
  if (at === -1) return address;
  return (
    <>
      {address.slice(0, at + 1)}
      <wbr />
      {address.slice(at + 1)}
    </>
  );
}
