import { useCallback, useEffect, useState } from "react";
import { thermalBankApi } from "../services/apiClient";
import type {
  Factory,
  HealthResponse,
  HeatDemand,
  HeatSource,
  ORCConfiguration,
  StorageConfiguration,
} from "../types";

export interface ThermalParkState {
  health: HealthResponse | null;
  factories: Factory[];
  heatSources: HeatSource[];
  heatDemands: HeatDemand[];
  storage: StorageConfiguration | null;
  orc: ORCConfiguration | null;
}

export function isSimulatedRecord(name: string): boolean {
  return name.toLowerCase().includes("(simulated)");
}

export function useThermalData() {
  const [data, setData] = useState<ThermalParkState>({
    health: null,
    factories: [],
    heatSources: [],
    heatDemands: [],
    storage: null,
    orc: null,
  });
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [health, factories, storage, orc] = await Promise.all([
        thermalBankApi.getHealth().catch(() => null),
        thermalBankApi.listFactories(),
        thermalBankApi.getStorage().catch(() => null),
        thermalBankApi.getORCConfig().catch(() => null),
      ]);

      const [sourcesLists, demandsLists] = await Promise.all([
        Promise.all(factories.map((f) => thermalBankApi.listHeatSources(f.id).catch(() => []))),
        Promise.all(factories.map((f) => thermalBankApi.listHeatDemands(f.id).catch(() => []))),
      ]);

      setData({
        health,
        factories,
        heatSources: sourcesLists.flat(),
        heatDemands: demandsLists.flat(),
        storage,
        orc,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load ThermalBank data");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return { data, isLoading, error, refresh };
}
