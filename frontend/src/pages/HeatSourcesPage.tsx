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
import { fmtPct, fmtPower, fmtTemp } from "@/lib/format";
import { humanize } from "@/lib/utils";
import { api } from "@/services";
import type { Factory, HeatSource } from "@/types";

interface HeatSourcesBundle {
  factories: Factory[];
  sources: HeatSource[];
}

async function fetchHeatSourcesBundle(): Promise<HeatSourcesBundle> {
  const factories = await api.listFactories();
  const sourceLists = await Promise.all(factories.map((f) => api.listHeatSources(f.id)));
  return { factories, sources: sourceLists.flat() };
}

export function HeatSourcesPage() {
  const navigate = useNavigate();
  const { data, isLoading, error, refetch } = useApi(fetchHeatSourcesBundle, []);
  const [search, setSearch] = React.useState("");
  const [typeFilter, setTypeFilter] = React.useState("all");
  const [factoryFilter, setFactoryFilter] = React.useState("all");
  const [deleteTarget, setDeleteTarget] = React.useState<HeatSource | null>(null);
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
    return data.sources.filter((s) => {
      if (q && !s.name.toLowerCase().includes(q)) return false;
      if (typeFilter !== "all" && s.source_type !== typeFilter) return false;
      if (factoryFilter !== "all" && s.factory_id !== factoryFilter) return false;
      return true;
    });
  }, [data, search, typeFilter, factoryFilter]);

  const handleConfirmDelete = async () => {
    if (!deleteTarget || isDeleting) return;
    setIsDeleting(true);
    setActionError(null);
    try {
      await api.deleteHeatSource(deleteTarget.id);
      setDeleteTarget(null);
      refetch();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Failed to delete heat source.");
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-8">
      <section className="flex flex-wrap items-end justify-between gap-4 border-b border-[#dcd6c8] pb-6">
        <div className="max-w-2xl space-y-2">
          <div className="flex items-center gap-2">
            <span className="font-mono-tech text-[11px] uppercase tracking-[0.14em] text-[#ea580c]">
              Thermal Supply Streams
            </span>
            {data && <Badge tone="amber">{data.sources.length} total</Badge>}
          </div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-[#1c1f24] sm:text-4xl">
            WASTE-HEAT STREAMS.
            <br />
            <span className="text-[#ea580c]">RECOVERY POTENTIAL.</span>
          </h1>
          <p className="text-sm text-slate-600">
            Registered industrial waste-heat sources, operating temperatures, and recoverable thermal power (kW).
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={refetch} disabled={isLoading}>
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </Button>
          <Button size="sm" onClick={() => navigate("/heat-sources/new")}>
            <Plus className="h-4 w-4" />
            Add Heat Source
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
                placeholder="Search heat source name..."
                className="pl-9"
              />
            </div>

            <Select value={typeFilter} onValueChange={setTypeFilter}>
              <SelectTrigger>
                <SelectValue placeholder="All source types" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Source Types</SelectItem>
                <SelectItem value="kiln_exhaust">Kiln Exhaust</SelectItem>
                <SelectItem value="furnace_offgas">Furnace Offgas</SelectItem>
                <SelectItem value="slag_cooling">Slag Cooling</SelectItem>
                <SelectItem value="dryer_exhaust">Dryer Exhaust</SelectItem>
                <SelectItem value="boiler_flue">Boiler Flue</SelectItem>
                <SelectItem value="compressor_heat">Compressor Heat</SelectItem>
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
                title="No matching heat sources"
                description="Adjust your search or filters, or register a new heat source."
              />
            </div>
          ) : (
            <Table>
              <THead>
                <TR>
                  <TH>Heat Source</TH>
                  <TH>Factory</TH>
                  <TH>Type</TH>
                  <TH>Thermal Power</TH>
                  <TH>Recoverable</TH>
                  <TH>Temp</TH>
                  <TH>Availability</TH>
                  <TH>Status</TH>
                  <TH className="text-right">Actions</TH>
                </TR>
              </THead>
              <TBody>
                {filtered.map((s) => (
                  <TR key={s.id}>
                    <TD>
                      <button
                        type="button"
                        onClick={() => navigate(`/heat-sources/${s.id}`)}
                        className="text-left font-medium text-slate-900 hover:text-teal-700 hover:underline"
                      >
                        {s.name}
                      </button>
                    </TD>
                    <TD className="text-xs text-slate-600">
                      {factoryMap.get(s.factory_id)?.name ?? s.factory_id}
                    </TD>
                    <TD>{humanize(s.source_type)}</TD>
                    <TD>{fmtPower(s.thermal_power_kw)}</TD>
                    <TD className="font-medium text-emerald-700">{fmtPower(s.recoverable_power_kw)}</TD>
                    <TD className="whitespace-nowrap">{fmtTemp(s.temperature_c)}</TD>
                    <TD>{fmtPct(s.availability_factor * 100, 0)}</TD>
                    <TD>
                      <Badge tone={s.is_active ? "green" : "neutral"}>
                        {s.is_active ? "Active" : "Inactive"}
                      </Badge>
                    </TD>
                    <TD className="text-right">
                      <div className="inline-flex items-center gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`View ${s.name}`}
                          onClick={() => navigate(`/heat-sources/${s.id}`)}
                        >
                          <Eye className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Edit ${s.name}`}
                          onClick={() => navigate(`/heat-sources/${s.id}/edit`)}
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Delete ${s.name}`}
                          onClick={() => setDeleteTarget(s)}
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
        title="Delete Heat Source"
        description={`Are you sure you want to delete "${deleteTarget?.name ?? ""}"? This action permanently removes the heat source from the industrial park.`}
        isConfirming={isDeleting}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
