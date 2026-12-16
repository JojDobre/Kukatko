import PageFx from "@/components/PageFx";

/** Pri každom prechode na inú stránku sa obsah objaví s animáciou podľa druhu prechodu. */
export default function Template({ children }: { children: React.ReactNode }) {
  return <PageFx>{children}</PageFx>;
}
