import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/hooks/use-auth";
import { Loader2, Shield, Key } from "lucide-react";

export default function LoginForm() {
  const [pin, setPin] = useState(["", "", "", ""]);
  const [adminKey, setAdminKey] = useState("");
  const [error, setError] = useState("");
  const { login, loginAdmin, isLoading } = useAuth();

  const handlePinChange = (index: number, value: string) => {
    if (value.length > 1) return; // Only allow single digits
    if (value && !/^\d$/.test(value)) return; // Only allow digits

    const newPin = [...pin];
    newPin[index] = value;
    setPin(newPin);

    // Auto-focus next input
    if (value && index < 3) {
      const nextInput = document.querySelector(`input[data-index="${index + 1}"]`) as HTMLInputElement;
      nextInput?.focus();
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent) => {
    if (e.key === "Backspace" && !pin[index] && index > 0) {
      const prevInput = document.querySelector(`input[data-index="${index - 1}"]`) as HTMLInputElement;
      prevInput?.focus();
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    const pinValue = pin.join("").trim();
    if (pinValue.length !== 4) {
      setError("PIN must be exactly 4 digits");
      return;
    }

    try {
      await login(pinValue);
    } catch (err) {
      setError("Invalid PIN. Please try again.");
    }
  };

  const handleAdminSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!adminKey.trim()) {
      setError("Admin key is required");
      return;
    }

    try {
      await loginAdmin(adminKey);
    } catch (err) {
      setError("Invalid admin key. Please try again.");
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-background">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center space-y-2">
          <CardTitle className="text-2xl font-bold">Potato Transport Control</CardTitle>
          <p className="text-muted-foreground">Enter your PIN to continue</p>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="pin" className="w-full">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="pin" className="flex items-center gap-2">
                <Key className="h-4 w-4" />
                PIN Login
              </TabsTrigger>
              <TabsTrigger value="admin" className="flex items-center gap-2">
                <Shield className="h-4 w-4" />
                Admin Login
              </TabsTrigger>
            </TabsList>
            
            <TabsContent value="pin" className="space-y-6 mt-6">
              <form onSubmit={handleSubmit} className="space-y-6">
                <div className="flex justify-center space-x-3">
                  {pin.map((digit, index) => (
                    <Input
                      key={index}
                      data-index={index}
                      data-testid={`pin-input-${index}`}
                      type="password"
                      maxLength={1}
                      className="pin-input"
                      value={digit}
                      onChange={(e) => handlePinChange(index, e.target.value)}
                      onKeyDown={(e) => handleKeyDown(index, e)}
                      disabled={isLoading}
                    />
                  ))}
                </div>
                
                <Button 
                  type="submit" 
                  className="w-full text-lg py-3" 
                  disabled={isLoading}
                  data-testid="pin-login-submit"
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Signing In...
                    </>
                  ) : (
                    "Sign In with PIN"
                  )}
                </Button>
                
                <div className="text-center text-sm text-muted-foreground">
                  <p>Enter your 4-digit PIN</p>
                </div>
              </form>
            </TabsContent>
            
            <TabsContent value="admin" className="space-y-6 mt-6">
              <form onSubmit={handleAdminSubmit} className="space-y-6">
                <div className="space-y-2">
                  <Input
                    type="password"
                    placeholder="Enter admin key"
                    value={adminKey}
                    onChange={(e) => setAdminKey(e.target.value)}
                    disabled={isLoading}
                    data-testid="admin-key-input"
                  />
                </div>
                
                <Button 
                  type="submit" 
                  className="w-full text-lg py-3" 
                  disabled={isLoading}
                  data-testid="admin-login-submit"
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Signing In...
                    </>
                  ) : (
                    "Sign In as Admin"
                  )}
                </Button>
                
                <div className="text-center text-sm text-muted-foreground">
                  <p>Observer role admin access</p>
                </div>
              </form>
            </TabsContent>
            
            {error && (
              <div className="mt-4 text-center">
                <p className="text-destructive text-sm" data-testid="login-error">
                  {error}
                </p>
              </div>
            )}
          </Tabs>
        </CardContent>
      </Card>
    </div>
  );
}
