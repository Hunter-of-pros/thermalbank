import { Eye, Pencil, Plus, RefreshCw, Search, Trash2 } from "lucide-react";
import * as React from "react";
import { useNavigate } from "react-router-dom";
import { EmptyState, ErrorState, LoadingState } from "@/components/common/StateViews";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge, Table, TBody, TD, TH, THead, TR } from "@/components/ui/primitives";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useApi } from "@/hooks/useApi";
import { fmtPct } from "@/lib/format";
import { humanize } from "@/lib/utils";
import { api } from "@/services";
import type { Factory } from "@/types";

export function FactoriesPage() {
  const navigate = useNavigate();
  const { data: factories, isLoading, error, refetch } = useApi(() => api.listFactories(), []);
  const [search, setSearch] = React.useState("");
  const [industryFilter, setIndustryFilter] = React.useState<string>("all");
  const [roleFilter, setRoleFilter] = React.useState<string>("all");
  const [deletingId, setDeletingId] = React.useState<string | null>(null);
  const [actionError, setActionError] = React.useState<string | null>(null);

  const filtered = React.useMemo(() => {
    if (!factories) return [];
    const q = search.trim().toLowerCase();
    return factories.filter((f) => {
      if (q && !f.name.toLowerCase().includes(q)) return false;
      if (industryFilter !== "all" && f.factory_type !== industryFilter) return false;
      if (roleFilter !== "all" && f.role !== roleFilter) return false;
      return true;
    });
  }, [factories, search, industryFilter, roleFilter]);

  const handleDelete = async (factory: Factory) => {
    if (!window.confirm(`Delete "${factory.name}"? This cannot be undone.`)) return;
    setDeletingId(factory.id);
    setActionError(null);
    try {
      await api.deleteFactory(factory.id);
      refetch();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Failed to delete factory.");
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Factory Directory</h2>
          <p className="text-sm text-muted-foreground">
            Manage industrial park facilities, roles, coordinates, and schedules
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={refetch} disabled={isLoading}>
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </Button>
          <Button size="sm" onClick={() => navigate("/factories/new")}>
            <Plus className="h-4 w-4" />
            Add Factory
          </Button>
        </div>
      </div>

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
                placeholder="Search factory name..."
                className="pl-9"
              />
            </div>

            <Select value={industryFilter} onValueChange={setIndustryFilter}>
              <SelectTrigger>
                <SelectValue placeholder="All industries" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Industries</SelectItem>
                <SelectItem value="cement">Cement</SelectItem>
                <SelectItem value="steel">Steel</SelectItem>
                <SelectItem value="textile">Textile</SelectItem>
                <SelectItem value="food_processing">Food Processing</SelectItem>
              </SelectContent>
            </Select>

            <Select value={roleFilter} onValueChange={setRoleFilter}>
              <SelectTrigger>
                <SelectValue placeholder="All roles" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Roles</SelectItem>
                <SelectItem value="producer">Producer</SelectItem>
                <SelectItem value="consumer">Consumer</SelectItem>
                <SelectItem value="prosumer">Prosumer</SelectItem>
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
                title="No matching factories"
                description="Adjust your search or filters, or add a new factory."
              />
            </div>
          ) : (
            <Table>
              <THead>
                <TR>
                  <TH>Factory</TH>
                  <TH>Industry</TH>
                  <TH>Role</TH>
                  <TH>Schedule</TH>
                  <TH>Coordinates (m)</TH>
                  <TH>Status</TH>
                  <TH className="text-right">Actions</TH>
                </TR>
              </THead>
              <TBody>
                {filtered.map((f) => (
                  <TR key={f.id}>
                    <TD>
                      <button
                        type="button"
                        onClick={() => navigate(`/factories/${f.id}`)}
                        className="text-left font-medium text-slate-900 hover:text-teal-700 hover:underline"
                      >
                        {f.name}
                      </button>
                    </TD>
                    <TD>{humanize(f.factory_type)}</TD>
                    <TD>
                      <Badge tone={f.role === "producer" ? "teal" : f.role === "prosumer" ? "blue" : "neutral"}>
                        {humanize(f.role)}
                      </Badge>
                    </TD>
                    <TD className="text-xs text-slate-600">
                      {f.operating_schedule.start_hour}:00–{f.operating_schedule.end_hour}:00 ·{" "}
                      {f.operating_schedule.days_per_week}d/wk ·{" "}
                      {fmtPct(f.operating_schedule.capacity_factor * 100, 0)}
                    </TD>
                    <TD className="text-xs text-slate-600">
                      ({f.coordinates.x_m}, {f.coordinates.y_m}, {f.coordinates.z_m})
                    </TD>
                    <TD>
                      <Badge tone={f.is_active ? "green" : "neutral"}>
                        {f.is_active ? "Active" : "Inactive"}
                      </Badge>
                    </TD>
                    <TD className="text-right">
                      <div className="inline-flex items-center gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`View ${f.name}`}
                          onClick={() => navigate(`/factories/${f.id}`)}
                        >
                          <Eye className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Edit ${f.name}`}
                          onClick={() => navigate(`/factories/${f.id}/edit`)}
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Delete ${f.name}`}
                          disabled={deletingId === f.id}
                          onClick={() => handleDelete(f)}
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
    </div>
  );
}
