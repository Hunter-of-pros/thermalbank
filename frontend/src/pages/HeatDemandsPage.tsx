import { Eye, Pencil, Plus, RefreshCw, Search, Trash2 } from "lucide-react";
import * as React from "react";
import { useNavigate } from "react-router-dom";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { EmptyState, ErrorState, LoadingState } from "@/components/common/StateViews";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge, Table, TBody, TD, TH, THead, TR } from "@/components/ui/primitives";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useApi } from "@/hooks/useApi";
import { fmtPower, fmtTemp } from "@/lib/format";
import { humanize } from "@/lib/utils";
import { api } from "@/services";
import type { Factory, HeatDemand } from "@/types";

interface HeatDemandsBundle {
  factories: Factory[];
  demands: HeatDemand[];
}

async function fetchHeatDemandsBundle(): Promise<HeatDemandsBundle> {
  const factories = await api.listFactories();
  const demandLists = await Promise.all(factories.map((f) => api.listHeatDemands(f.id)));
  return { factories, demands: demandLists.flat() };
}

export function HeatDemandsPage() {
  const navigate = useNavigate();
  const { data, isLoading, error, refetch } = useApi(fetchHeatDemandsBundle, []);
  const [search, setSearch] = React.useState("");
  const [processFilter, setProcessFilter] = React.useState("all");
  const [factoryFilter, setFactoryFilter] = React.useState("all");
  const [deleteTarget, setDeleteTarget] = React.useState<HeatDemand | null>(null);
  const [isDeleting, setIsDeleting] = React.useState(false);
  const [actionError, setActionError] = React.useState<string | null>(null);

  const factoryMap = React.useMemo(() => {
    const map = new Map<string, Factory>();
    data?.factories.forEach((f) => map.set(f.id, f));
    return map;
  }, [data]);

  const filtered = React.useMemo(() => {
    if (!data) return [];
    const q = search.trim().toLowerCase();
    return data.demands.filter((d) => {
      if (q && !d.name.toLowerCase().includes(q)) return false;
      if (processFilter !== "all" && d.process_type !== processFilter) return false;
      if (factoryFilter !== "all" && d.factory_id !== factoryFilter) return false;
      return true;
    });
  }, [data, search, processFilter, factoryFilter]);

  const handleConfirmDelete = async () => {
    if (!deleteTarget || isDeleting) return;
    setIsDeleting(true);
    setActionError(null);
    try {
      await api.deleteHeatDemand(deleteTarget.id);
      setDeleteTarget(null);
      refetch();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Failed to delete heat demand.");
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-8">
      <section className="flex flex-wrap items-end justify-between gap-4 border-b border-[#dcd6c8] pb-6">
        <div className="max-w-2xl space-y-2">
          <div className="flex items-center gap-2">
            <span className="font-mono-tech text-[11px] uppercase tracking-[0.14em] text-[#0284c7]">
              Process Heat Destinations
            </span>
            {data && <Badge tone="blue">{data.demands.length} total</Badge>}
          </div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-[#1c1f24] sm:text-4xl">
            PROCESS DEMANDS.
            <br />
            <span className="text-[#0284c7]">THERMAL TARGETS.</span>
          </h1>
          <p className="text-sm text-slate-600">
            Registered thermal process demands, required temperatures (°C), and dispatch priorities.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={refetch} disabled={isLoading}>
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </Button>
          <Button size="sm" onClick={() => navigate("/heat-demands/new")}>
            <Plus className="h-4 w-4" />
            Add Heat Demand
          </Button>
        </div>
      </section>

      {actionError && (
        <div className="rounded-md border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {actionError}
        </div>
      )}

      <Card>
        <CardHeader className="pb-4">
          <CardTitle className="text-sm">Filter & Search</CardTitle>
          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search demand name..."
                className="pl-9"
              />
            </div>

            <Select value={processFilter} onValueChange={setProcessFilter}>
              <SelectTrigger>
                <SelectValue placeholder="All process types" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Process Types</SelectItem>
                <SelectItem value="dyeing">Dyeing</SelectItem>
                <SelectItem value="drying">Drying</SelectItem>
                <SelectItem value="steam_generation">Steam Generation</SelectItem>
                <SelectItem value="pasteurization">Pasteurization</SelectItem>
                <SelectItem value="sterilization">Sterilization</SelectItem>
                <SelectItem value="preheating">Preheating</SelectItem>
                <SelectItem value="space_heating">Space Heating</SelectItem>
                <SelectItem value="other">Other</SelectItem>
              </SelectContent>
            </Select>

            <Select value={factoryFilter} onValueChange={setFactoryFilter}>
              <SelectTrigger>
                <SelectValue placeholder="All factories" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Factories</SelectItem>
                {data?.factories.map((f) => (
                  <SelectItem key={f.id} value={f.id}>
                    {f.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-5">
              <LoadingState rows={4} />
            </div>
          ) : error ? (
            <div className="p-5">
              <ErrorState message={error} onRetry={refetch} />
            </div>
          ) : filtered.length === 0 ? (
            <div className="p-5">
              <EmptyState
                title="No matching heat demands"
                description="Adjust your search or filters, or register a new heat demand."
              />
            </div>
          ) : (
            <Table>
              <THead>
                <TR>
                  <TH>Demand</TH>
                  <TH>Factory</TH>
                  <TH>Process</TH>
                  <TH>Required Power</TH>
                  <TH>Required Temp</TH>
                  <TH>Priority</TH>
                  <TH>Status</TH>
                  <TH className="text-right">Actions</TH>
                </TR>
              </THead>
              <TBody>
                {filtered.map((d) => (
                  <TR key={d.id}>
                    <TD>
                      <button
                        type="button"
                        onClick={() => navigate(`/heat-demands/${d.id}`)}
                        className="text-left font-medium text-slate-900 hover:text-teal-700 hover:underline"
                      >
                        {d.name}
                      </button>
                    </TD>
                    <TD className="text-xs text-slate-600">
                      {factoryMap.get(d.factory_id)?.name ?? d.factory_id}
                    </TD>
                    <TD>{humanize(d.process_type)}</TD>
                    <TD className="font-medium text-teal-700">{fmtPower(d.required_power_kw)}</TD>
                    <TD>{fmtTemp(d.required_temperature_c)}</TD>
                    <TD>P{d.priority}</TD>
                    <TD>
                      <Badge tone={d.is_active ? "green" : "neutral"}>
                        {d.is_active ? "Active" : "Inactive"}
                      </Badge>
                    </TD>
                    <TD className="text-right">
                      <div className="inline-flex items-center gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`View ${d.name}`}
                          onClick={() => navigate(`/heat-demands/${d.id}`)}
                        >
                          <Eye className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Edit ${d.name}`}
                          onClick={() => navigate(`/heat-demands/${d.id}/edit`)}
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Delete ${d.name}`}
                          onClick={() => setDeleteTarget(d)}
                        >
                          <Trash2 className="h-4 w-4 text-rose-600" />
                        </Button>
                      </div>
                    </TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Delete Heat Demand"
        description={`Are you sure you want to delete "${deleteTarget?.name ?? ""}"? This action permanently removes the heat demand.`}
        isConfirming={isDeleting}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
