"use client";

import React, { useState } from "react";
import { DashboardLayout } from "@/components/layout/dashboard-layout";
import { CardContainer } from "@/components/ui/card-container";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Loader2, Upload, Play, FileSpreadsheet } from "lucide-react";
import { toast } from "react-hot-toast";

export default function TempCollectionImportPage() {
  const [file, setFile] = useState<File | null>(null);
  const [syncSkippedRadius, setSyncSkippedRadius] = useState(true);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any>(null);

  const runImport = async (dryRun: boolean) => {
    setLoading(true);
    setResult(null);
    try {
      const formData = new FormData();
      if (file) formData.append("file", file);
      formData.append("dryRun", dryRun ? "true" : "false");
      formData.append("syncSkippedRadius", !dryRun && syncSkippedRadius ? "true" : "false");

      const res = await fetch("/api/import/temp-collection-excel", {
        method: "POST",
        body: formData,
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        throw new Error(data?.error || "Import failed");
      }
      setResult(data.data);
      toast.success(dryRun ? "Dry run completed" : "Collection Excel imported & RADIUS synced!");
    } catch (err: any) {
      toast.error(err?.message || "Failed to import collection Excel");
    } finally {
      setLoading(false);
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-6 max-w-4xl">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <FileSpreadsheet className="h-6 w-6 text-emerald-600" />
            Temporary Collection Excel Import
          </h1>
          <p className="text-sm text-muted-foreground">
            Imports subscriber renewals from the collection Excel, skips subscribers who already have the same plan &amp; expiration date, and updates Billing, Subscription, and RADIUS.
          </p>
        </div>

        <CardContainer title="Upload or Run Default Migration Excel">
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Collection Excel (.xlsx) — Optional (defaults to server migration file if empty)</Label>
              <Input
                type="file"
                accept=".xlsx,.xls"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
              />
            </div>
            <label className="flex items-center gap-2 text-xs text-muted-foreground cursor-pointer select-none">
              <input
                type="checkbox"
                checked={syncSkippedRadius}
                onChange={(e) => setSyncSkippedRadius(e.target.checked)}
                className="rounded border-input"
              />
              <span>Also sync FreeRADIUS for skipped/already-matched rows (use this to catch up RADIUS after a partial run)</span>
            </label>
            <div className="flex flex-wrap gap-3">
              <Button variant="outline" disabled={loading} onClick={() => runImport(true)}>
                {loading ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Play className="h-4 w-4 mr-2" />}
                Dry Run (Preview Only)
              </Button>
              <Button disabled={loading} onClick={() => runImport(false)}>
                {loading ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Upload className="h-4 w-4 mr-2" />}
                Run Live Import &amp; Sync RADIUS
              </Button>
            </div>
          </div>
        </CardContainer>

        {result && (
          <CardContainer title={result.dryRun ? "Dry Run Summary" : "Import Summary"}>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-sm">
              <div className="p-3 rounded border">Total Rows: <strong>{result.totalRows}</strong></div>
              <div className="p-3 rounded border text-emerald-600">Imported / Updated: <strong>{result.imported}</strong></div>
              <div className="p-3 rounded border text-amber-600">Skipped (Same Plan &amp; Expiry): <strong>{result.skippedSamePlanAndExpiry}</strong></div>
              <div className="p-3 rounded border">RADIUS Synced: <strong>{result.radiusSynced}</strong></div>
              <div className="p-3 rounded border text-muted-foreground">Customer Not Found: <strong>{result.notFoundCustomers}</strong></div>
              <div className="p-3 rounded border text-muted-foreground">Unmatched Package: <strong>{result.unmatchedPackages}</strong></div>
            </div>
            {Array.isArray(result.errors) && result.errors.length > 0 && (
              <div className="mt-4 space-y-1">
                <Badge variant="destructive">Errors ({result.errors.length})</Badge>
                <pre className="text-xs bg-muted p-3 rounded overflow-x-auto max-h-48">
                  {result.errors.join("\n")}
                </pre>
              </div>
            )}
          </CardContainer>
        )}
      </div>
    </DashboardLayout>
  );
}
