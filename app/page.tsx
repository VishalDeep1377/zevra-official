import Nav from "@/components/Nav";
import Hero from "@/components/Hero";
import Sections from "@/components/Sections";
import Footer from "@/components/Footer";

export default function HomePage() {
  return (
    <>
      <a href="#about" className="skip-link">Skip to content</a>
      <Nav />
      <main>
        <Hero />
        <Sections />
      </main>
      <Footer />
    </>
  );
}
