import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "sonner";
import NotFound from "@/pages/not-found";
import { AppLayout } from "@/components/layout/AppLayout";
import Dashboard from "@/pages/Dashboard";
import Commands from "@/pages/Commands";
import Guilds from "@/pages/Guilds";
import Whitelist from "@/pages/Whitelist";
import Trash from "@/pages/Trash";
import { useEffect } from "react";

const queryClient = new QueryClient();

// Force dark mode on body
function DarkModeSetter() {
  useEffect(() => {
    document.documentElement.classList.add('dark');
  }, []);
  return null;
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <DarkModeSetter />
      <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
        <AppLayout>
          <Switch>
            <Route path="/" component={Dashboard} />
            <Route path="/commands" component={Commands} />
            <Route path="/guilds" component={Guilds} />
            <Route path="/whitelist" component={Whitelist} />
            <Route path="/trash" component={Trash} />
            <Route component={NotFound} />
          </Switch>
        </AppLayout>
      </WouterRouter>
      <Toaster theme="dark" position="bottom-right" />
    </QueryClientProvider>
  );
}

export default App;
