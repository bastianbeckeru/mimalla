import Footer from "@/components/footer";
import Navbar from "@/components/navbar";

export default function AccountLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="grid min-h-dvh grid-rows-[auto_1fr_auto] gap-y-4">
      <Navbar className="mx-auto w-full max-w-310 px-4 sm:px-6" />
      {children}
      <Footer className="mt-auto" />
    </div>
  );
}
