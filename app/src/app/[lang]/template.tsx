/** Pri každom prechode na inú stránku sa obsah plynulo objaví (CSS animácia .page-in). */
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="page-in">{children}</div>;
}
