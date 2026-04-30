import { Link, useLocation } from "wouter";
import { useGetMe, useLogout } from "@workspace/api-client-react";
import { LogOut, MapPin, Wallet as WalletIcon, Calendar, Building2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import NotificationBell from "@/components/notification-bell";

export default function Layout({ children }: { children: React.ReactNode }) {
  const [location, setLocation] = useLocation();
  const { data } = useGetMe();
  const logout = useLogout();

  const handleLogout = () => {
    logout.mutate(undefined, {
      onSuccess: () => {
        setLocation("/login");
      }
    });
  };

  return (
    <div className="min-h-[100dvh] flex flex-col w-full bg-background">
      <header className="sticky top-0 z-50 w-full border-b bg-card/80 backdrop-blur-md">
        <div className="container max-w-5xl mx-auto px-4 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center text-primary-foreground font-bold text-xl">
              F
            </div>
            <span className="font-bold text-xl tracking-tight">FitBharat</span>
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium">
            <Link 
              href="/" 
              className={`transition-colors hover:text-primary ${location === '/' ? 'text-primary' : 'text-muted-foreground'}`}
            >
              Discover
            </Link>
            <Link 
              href="/bookings" 
              className={`transition-colors hover:text-primary ${location.startsWith('/bookings') ? 'text-primary' : 'text-muted-foreground'}`}
            >
              Bookings
            </Link>
            <Link 
              href="/wallet" 
              className={`transition-colors hover:text-primary ${location === '/wallet' ? 'text-primary' : 'text-muted-foreground'}`}
            >
              Wallet
            </Link>
            <Link 
              href="/admin" 
              className={`transition-colors hover:text-primary ${location.startsWith('/admin') ? 'text-primary' : 'text-muted-foreground'}`}
            >
              Partner
            </Link>
          </nav>

          <div className="flex items-center gap-2">
            {data?.wallet && (
              <Link href="/wallet">
                <div className="flex items-center gap-2 bg-primary/10 text-primary px-3 py-1.5 rounded-full font-bold">
                  <WalletIcon className="w-4 h-4" />
                  <span>{data.wallet.totalBalance} Cr</span>
                </div>
              </Link>
            )}
            <NotificationBell />
            <Button variant="ghost" size="icon" onClick={handleLogout} className="hidden md:flex">
              <LogOut className="w-5 h-5" />
            </Button>
          </div>
        </div>
      </header>

      <main className="flex-1 flex flex-col w-full">
        {children}
      </main>

      {/* Mobile bottom nav */}
      <nav className="md:hidden sticky bottom-0 z-50 border-t bg-card pb-safe">
        <div className="flex items-center justify-around h-16 px-4">
          <Link href="/" className={`flex flex-col items-center gap-1 text-xs font-medium ${location === '/' ? 'text-primary' : 'text-muted-foreground'}`}>
            <MapPin className="w-5 h-5" />
            Discover
          </Link>
          <Link href="/bookings" className={`flex flex-col items-center gap-1 text-xs font-medium ${location.startsWith('/bookings') ? 'text-primary' : 'text-muted-foreground'}`}>
            <Calendar className="w-5 h-5" />
            Bookings
          </Link>
          <Link href="/wallet" className={`flex flex-col items-center gap-1 text-xs font-medium ${location === '/wallet' ? 'text-primary' : 'text-muted-foreground'}`}>
            <WalletIcon className="w-5 h-5" />
            Wallet
          </Link>
          <Link href="/admin" className={`flex flex-col items-center gap-1 text-xs font-medium ${location.startsWith('/admin') ? 'text-primary' : 'text-muted-foreground'}`}>
            <Building2 className="w-5 h-5" />
            Partner
          </Link>
        </div>
      </nav>
    </div>
  );
}
