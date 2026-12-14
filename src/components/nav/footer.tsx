import { Link } from "@tanstack/react-router";
import Socials from "@/components/ui/socials";
import { SERVICE_NAV_GROUPS } from "@/lib/service-ia";
import Logo from "@/components/nav/logo";
import { ExternalLink } from "lucide-react";

export default function Footer() {
  return (
    <footer className="py-12 flex flex-col max-w-8xl mx-auto rounded-lg px-4 md:px-8 lg:px-8">
      <section className="w-full">
        <div className="flex flex-col md:flex-row justify-between space-y-8 md:space-y-0 mb-8 gap-4 md:gap-48">
          <div className="flex flex-col space-y-4 md:w-1/4">
            <span className="flex flex-col items-start gap-4">
              <Logo priority={false} className="mb-2" />

              <span className="min-w-full">
                <p className="text-sm">
                  Proudly serving Castle Hills, Flower Mound, Southlake, Frisco, and surrounding
                  areas.
                </p>
              </span>
              <Socials />
            </span>
          </div>

          <div className="md:w-3/4">
            <nav className="grid grid-cols-2 gap-6 md:gap-8 lg:grid-cols-4">
              <div>
                <h3 className="font-semibold mb-2">Company</h3>
                <ul className="space-y-1">
                  <li>
                    <a
                      href="/#about"
                      className="text-sm text-muted-foreground hover:text-primary hover:underline"
                    >
                      About Us
                    </a>
                  </li>
                  <li>
                    <a
                      href="/#services"
                      className="text-sm text-muted-foreground hover:text-primary hover:underline"
                    >
                      Services
                    </a>
                  </li>
                  <li>
                    <Link
                      to="/ballpark-estimate"
                      className="text-sm text-muted-foreground hover:text-primary hover:underline"
                    >
                      Ballpark estimate
                    </Link>
                  </li>
                  <li>
                    <Link
                      to="/contact-us"
                      className="text-sm text-muted-foreground hover:text-primary hover:underline"
                    >
                      Contact
                    </Link>
                  </li>
                  <li>
                    <Link
                      to="/privacy"
                      className="text-sm text-muted-foreground hover:text-primary hover:underline"
                    >
                      Privacy Policy
                    </Link>
                  </li>
                </ul>
              </div>

              {SERVICE_NAV_GROUPS.map((group) => (
                <div key={group.id}>
                  <h3 className="font-semibold mb-2">{group.title}</h3>
                  <ul className="space-y-1">
                    <li>
                      <Link
                        to={group.href}
                        className="text-sm text-muted-foreground hover:text-primary hover:underline"
                      >
                        All {group.title}
                      </Link>
                    </li>
                    {group.children.map((child) => (
                      <li key={child.href}>
                        <Link
                          to={child.href}
                          className="text-sm text-muted-foreground hover:text-primary hover:underline"
                        >
                          {child.title}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}

              <div>
                <h3 className="font-semibold mb-2">Trusted Vendors</h3>
                <ul className="space-y-1">
                  <li className="flex items-center gap-1">
                    <a
                      href="https://www.zebrajunkremoval.net/"
                      target="_blank"
                      className="text-sm text-muted-foreground hover:text-primary hover:underline flex items-center gap-1"
                      rel="noreferrer"
                    >
                      Zebra Junk Removal <ExternalLink size={12} />
                    </a>
                  </li>
                </ul>
              </div>
            </nav>
          </div>
        </div>

        <div className="border-t border-muted-foreground/20 my-8" />

        <div className="text-center">
          <p className="text-sm text-muted-foreground">
            &copy; {new Date().getFullYear()} Castle Hills Stain and Restoration LLC
            D.B.A. Castle Hills Painting.{" "}
            <br className="sm:hidden" /> Website by{" "}
            <a
              href="https://radiataweb.com"
              target="_blank"
              className="text-accent"
              rel="noreferrer"
            >
              Radiata Web
            </a>
            .
          </p>
          <p className="text-xs text-muted-foreground mt-2">
            Sherwin-Williams Emerald&reg; and Sherwin-Williams Duration&reg; are registered
            trademarks of The Sherwin-Williams Company. Romabio Classico Limewash&reg; is a
            registered trademark of Romabio Paints, LLC.
          </p>
        </div>
      </section>
    </footer>
  );
}
