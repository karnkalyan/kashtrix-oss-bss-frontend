// components/services/service-configure-dialog.tsx - FIXED VERSION
"use client";

import { useEffect, useState } from "react";
import { apiRequest } from "@/lib/api";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { ISPService } from "@/types/service.types";
import { ServicesAPI } from "@/lib/api/service";
import { toast } from "react-hot-toast";

const defaultServiceTemplates: Record<string, { baseUrl: string; apiVersion: string; config: string }> = {
    GEMINI: {
        baseUrl: "https://generativelanguage.googleapis.com",
        apiVersion: "v1beta",
        config: JSON.stringify({ provider: "google", model: "gemini-2.5-flash", temperature: 0.4, defaultCredentials: { api_key: "" } }, null, 2)
    },
    OPENAI: {
        baseUrl: "https://api.openai.com",
        apiVersion: "v1",
        config: JSON.stringify({ provider: "openai", model: "gpt-5-mini", defaultCredentials: { api_key: "" } }, null, 2)
    },
    ANTHROPIC: {
        baseUrl: "https://api.anthropic.com",
        apiVersion: "v1",
        config: JSON.stringify({ provider: "anthropic", model: "claude-sonnet", defaultCredentials: { api_key: "" } }, null, 2)
    },
    TSHUL: {
        baseUrl: "https://kisan-net.tshul.app/api",
        apiVersion: "v1",
        config: JSON.stringify({
            is_pan_necessary: true,
            timeout: 30000,
            retryAttempts: 3,
            demoCredentials: {
                username: "",
                password: ""
            }
        }, null, 2)
    },
    NEPURIX: {
        baseUrl: "https://your-nepurix-host.example",
        apiVersion: "v1",
        config: JSON.stringify({ isDefault: true, is_pan_necessary: false, timeout: 30000, retryAttempts: 3 }, null, 2)
    },
    RADIUS: {
        baseUrl: "http://10.3.2.6:3005/api",
        apiVersion: "v1",
        config: JSON.stringify({
            timeout: 10000,
            secret: "",
            defaultCredentials: {
                username: "",
                password: ""
            }
        }, null, 2)
    },
    YEASTAR: {
        baseUrl: "http://10.3.2.50",
        apiVersion: "v2.0.0",
        config: JSON.stringify({
            tcp_port: 8333,
            api_port: 80,
            version: "2.0.0",
            defaultCredentials: {
                pbx_ip: "",
                username: "",
                password: ""
            }
        }, null, 2)
    },
    ASTERISK: {
        baseUrl: "http://10.3.2.51",
        apiVersion: "v1",
        config: JSON.stringify({
            ami_port: 5038,
            ari_port: 8088,
            ari_app_name: "kisan",
            defaultCredentials: {
                ami_host: "",
                ami_port: "",
                ami_username: "",
                ami_password: "",
                ari_host: "",
                ari_port: "",
                ari_username: "",
                ari_password: "",
                ari_app_name: ""
            }
        }, null, 2)
    },
    NETTV: {
        baseUrl: "https://resources.geniustv.dev.geniussystems.com.np",
        apiVersion: "v1",
        config: JSON.stringify({
            timeout: 60000,
            retry: 3,
            defaultCredentials: {
                api_key: "",
                api_secret: "",
                app_key: "",
                app_secret: "",
                reseller_id: "",
                reseller_username: ""
            }
        }, null, 2)
    },
    MIKROTIK: {
        baseUrl: "http://10.1.5.2",
        apiVersion: "v1",
        config: JSON.stringify({
            port: 8728,
            use_ssl: false,
            timeout: 5000,
            defaultCredentials: {
                username: "bipin",
                password: "bipin"
            }
        }, null, 2)
    },
    ESEWA: {
        baseUrl: "https://rc-epay.esewa.com.np",
        apiVersion: "v1",
        config: JSON.stringify({
            integrationMode: "TOKEN_BASED",
            environment: "uat",
            tokenEnabled: true,
            epayEnabled: true,
            productCode: "EPAYTEST",
            epaySecretKey: "8gBm/:&EnhH.1/q",
            timeout: 30000
        }, null, 2)
    },
    KHALTI: {
        baseUrl: "https://khalti.com/api/v2",
        apiVersion: "v2",
        config: JSON.stringify({
            environment: "test",
            timeout: 30000
        }, null, 2)
    },
    GENIEACS: {
        baseUrl: "http://10.3.2.6:7557",
        apiVersion: "v1",
        config: JSON.stringify({
            timeout: 10000,
            defaultCredentials: {
                username: "admin",
                password: "password",
                base_url: "http://10.3.2.6:7557"
            }
        }, null, 2)
    },
    AAKASHSMS: {
        baseUrl: "https://sms.aakashsms.com",
        apiVersion: "v4",
        config: JSON.stringify({
            timeout: 30000,
            defaultCredentials: {
                auth_token: "",
                sender_id: ""
            }
        }, null, 2)
    },
    SPARROWSMS: {
        baseUrl: "http://api.sparrowsms.com/v2",
        apiVersion: "v2",
        config: JSON.stringify({
            timeout: 30000,
            defaultCredentials: {
                auth_token: "",
                sender_id: ""
            }
        }, null, 2)
    },
    KASHTRIX_SMS_GATEWAY: {
        baseUrl: "http://localhost:3200",
        apiVersion: "v1",
        config: JSON.stringify({
            sim_slot: "",
            device_id: ""
        }, null, 2)
    },
    TWILIO: {
        baseUrl: "https://api.twilio.com/2010-04-01",
        apiVersion: "2010-04-01",
        config: JSON.stringify({
            timeout: 15000,
            defaultCredentials: {
                account_sid: "",
                auth_token: "",
                from_number: "",
                messaging_service_sid: "",
                voice_twiml_url: ""
            }
        }, null, 2)
    }
};

interface ServiceConfigureDialogProps {
    service: ISPService;
    open: boolean;
    onOpenChange: (open: boolean) => void;
    onSuccess: () => void;
}

export function ServiceConfigureDialog({
    service,
    open,
    onOpenChange,
    onSuccess,
}: ServiceConfigureDialogProps) {
    const [loading, setLoading] = useState(false);
    const [gatewayDevices, setGatewayDevices] = useState<Array<{
        id: string;
        name: string;
        model?: string | null;
        online?: boolean;
        sims?: Array<{ slot: number; carrier?: string | null; displayName?: string | null }>;
    }>>([]);
    
    // Determine the template config based on the service code if service has no baseUrl (catalog view)
    const template = defaultServiceTemplates[service.service.code];
    
    const [formData, setFormData] = useState({
        baseUrl: service.baseUrl || template?.baseUrl || "",
        apiVersion: service.apiVersion || template?.apiVersion || "v1",
        isActive: service.isActive,
        config: service.config 
            ? (typeof service.config === 'string' ? service.config : JSON.stringify(service.config, null, 2))
            : (template?.config || "{}"),
    });

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        try {
            setLoading(true);

            let config;
            try {
                config = JSON.parse(formData.config);
            } catch {
                throw new Error("Invalid JSON configuration");
            }

            const response = await ServicesAPI.configureService({
                serviceCode: service.service.code,
                baseUrl: formData.baseUrl || undefined,
                apiVersion: formData.apiVersion,
                config,
                isActive: formData.isActive,
            });

            if (response.success) {
                toast.success(response.message || "Service configuration updated successfully");
                onSuccess();
                onOpenChange(false);
            } else {
                toast.error((response as any).error || "Failed to update service configuration");
            }
        } catch (error: any) {
            toast.error(error.message || "Failed to update service configuration");
        } finally {
            setLoading(false);
        }
    };

    const handleInputChange = (field: string, value: any) => {
        setFormData((prev) => ({ ...prev, [field]: value }));
    };

    const isKashtrixSmsGateway = service.service.code === "KASHTRIX_SMS_GATEWAY";

    useEffect(() => {
        if (!open || !isKashtrixSmsGateway) return;
        let cancelled = false;
        apiRequest<{ ok: boolean; devices: typeof gatewayDevices }>("/sms-gateway/devices", { suppressToast: true })
            .then((res) => {
                if (!cancelled && res?.ok && Array.isArray(res.devices)) {
                    setGatewayDevices(res.devices);
                }
            })
            .catch(() => {});
        return () => { cancelled = true; };
    }, [open, isKashtrixSmsGateway]);

    const gatewayConfig = (() => {
        try {
            const parsed = JSON.parse(formData.config || "{}");
            return {
                device_id: typeof parsed.device_id === "string" ? parsed.device_id : "",
                sim_slot: parsed.sim_slot !== undefined && parsed.sim_slot !== null ? String(parsed.sim_slot) : "",
            };
        } catch {
            return { device_id: "", sim_slot: "" };
        }
    })();

    const updateGatewayConfig = (patch: Partial<{ device_id: string; sim_slot: string }>) => {
        try {
            const parsed = JSON.parse(formData.config || "{}");
            const next = { ...parsed, ...patch };
            handleInputChange("config", JSON.stringify(next, null, 2));
        } catch {
            toast.error("Fix the configuration JSON before changing device/SIM selection");
        }
    };

    const selectedGatewayDevice = gatewayDevices.find((d) => d.id === gatewayConfig.device_id);
    const availableSims = selectedGatewayDevice?.sims?.length
        ? selectedGatewayDevice.sims
        : gatewayDevices.flatMap((d) => d.sims || []);

    const accountingService = ["TSHUL", "NEPURIX"].includes(service.service.code);
    const panNecessary = (() => {
        try {
            const config = JSON.parse(formData.config || "{}");
            return config.is_pan_necessary ?? config.requiresPan ?? service.service.code === "TSHUL";
        } catch {
            return service.service.code === "TSHUL";
        }
    })();
    const setPanNecessary = (checked: boolean) => {
        try {
            const config = JSON.parse(formData.config || "{}");
            config.is_pan_necessary = checked;
            handleInputChange("config", JSON.stringify(config, null, 2));
        } catch {
            toast.error("Fix the configuration JSON before changing PAN validation");
        }
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-[500px]">
                <form onSubmit={handleSubmit}>
                    <DialogHeader>
                        <DialogTitle>Configure {service.service.name}</DialogTitle>
                        <DialogDescription>
                            Update the service configuration and connection settings.
                        </DialogDescription>
                    </DialogHeader>

                    <div className="grid gap-4 py-4">
                        <div className="grid gap-2">
                            <Label htmlFor="baseUrl">Base URL *</Label>
                            <Input
                                id="baseUrl"
                                placeholder="https://api.example.com"
                                value={formData.baseUrl}
                                onChange={(e) => handleInputChange("baseUrl", e.target.value)}
                                required
                            />
                            <p className="text-xs text-gray-500">
                                The base URL for the service API (e.g., https://api.example.com)
                            </p>
                        </div>

                        {accountingService && <div className="flex items-center justify-between rounded-lg border p-3">
                            <div className="space-y-0.5">
                                <Label htmlFor="panNecessary">PAN number required</Label>
                                <p className="text-xs text-gray-500">Require a valid PAN when provisioning customers to {service.service.name}.</p>
                            </div>
                            <Switch id="panNecessary" checked={Boolean(panNecessary)} onCheckedChange={setPanNecessary} />
                        </div>}

                        {isKashtrixSmsGateway && (
                            <div className="grid gap-3 rounded-lg border p-3 bg-muted/30">
                                <div className="grid gap-1.5">
                                    <Label htmlFor="gatewayDeviceSelect">Default Android Device</Label>
                                    <select
                                        id="gatewayDeviceSelect"
                                        className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm"
                                        value={gatewayConfig.device_id}
                                        onChange={(e) => updateGatewayConfig({ device_id: e.target.value })}
                                    >
                                        <option value="">Auto (Any online paired device)</option>
                                        {gatewayDevices.map((dev) => (
                                            <option key={dev.id} value={dev.id}>
                                                {dev.name} {dev.online ? "(Online)" : "(Offline)"} — {dev.id.slice(0, 8)}...
                                            </option>
                                        ))}
                                    </select>
                                    <p className="text-xs text-muted-foreground">
                                        Pick a paired handset or leave as Auto to route via any online device.
                                    </p>
                                </div>
                                <div className="grid gap-1.5">
                                    <Label htmlFor="gatewaySimSelect">Default SIM Slot</Label>
                                    <select
                                        id="gatewaySimSelect"
                                        className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm"
                                        value={gatewayConfig.sim_slot}
                                        onChange={(e) => updateGatewayConfig({ sim_slot: e.target.value })}
                                    >
                                        <option value="">Auto (Device default SIM)</option>
                                        {Array.from(new Map(availableSims.map((s) => [String(s.slot), s])).values()).map((sim) => (
                                            <option key={sim.slot} value={String(sim.slot)}>
                                                Slot {sim.slot} — {sim.carrier || sim.displayName || "SIM"}
                                            </option>
                                        ))}
                                        {!availableSims.some((s) => String(s.slot) === "1") && <option value="1">Slot 1</option>}
                                        {!availableSims.some((s) => String(s.slot) === "2") && <option value="2">Slot 2</option>}
                                    </select>
                                </div>
                            </div>
                        )}

                        <div className="grid gap-2">
                            <Label htmlFor="apiVersion">API Version</Label>
                            <Input
                                id="apiVersion"
                                placeholder="v1"
                                value={formData.apiVersion}
                                onChange={(e) => handleInputChange("apiVersion", e.target.value)}
                            />
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor="config">Configuration (JSON)</Label>
                            <Textarea
                                id="config"
                                placeholder="{}"
                                value={formData.config}
                                onChange={(e) => handleInputChange("config", e.target.value)}
                                rows={6}
                                className="font-mono text-sm"
                            />
                            <p className="text-xs text-gray-500">
                                Service-specific configuration in JSON format
                            </p>
                        </div>

                        <div className="flex items-center justify-between">
                            <div className="space-y-0.5">
                                <Label htmlFor="isActive">Service Status</Label>
                                <p className="text-xs text-gray-500">
                                    Enable or disable this service
                                </p>
                            </div>
                            <Switch
                                id="isActive"
                                checked={formData.isActive}
                                onCheckedChange={(checked) => handleInputChange("isActive", checked)}
                            />
                        </div>
                    </div>

                    <DialogFooter>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => onOpenChange(false)}
                            disabled={loading}
                        >
                            Cancel
                        </Button>
                        <Button type="submit" disabled={loading}>
                            {loading ? "Saving..." : "Save Changes"}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
