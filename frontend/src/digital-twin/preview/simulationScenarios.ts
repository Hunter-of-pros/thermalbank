// Generated from thermalbank_engine.run_simulation()
import type { SimulationResult } from "../../../../shared/types/frontend-types";
export const SIMULATION_SCENARIOS: Record<"baseline" | "discharge", SimulationResult> = {
  "baseline": {
    "simulation_id": "cc3effe4-1da3-4c08-90ab-a819d13e817b",
    "scenario_name": "Baseline 24h Simulated Industrial Park",
    "status": "completed",
    "created_at": "2026-12-11T15:43:11.383886Z",
    "settings": {
      "duration_hours": 24.0,
      "timestep_hours": 1.0,
      "ambient_temp_c": 28.0,
      "internal_reuse_priority_pct": 100.0,
      "pipe_loss_per_100m_pct": 1.5,
      "min_temp_approach_c": 15.0,
      "electricity_price_usd_per_kwh": 0.12,
      "fuel_price_usd_per_kwh_thermal": 0.05,
      "co2_emission_factor_kg_per_kwh_thermal": 0.22,
      "co2_emission_factor_kg_per_kwh_electric": 0.45,
      "optimization_mode": "rule_based"
    },
    "energy_balance": {
      "total_waste_heat_kwh": 239207.6800000002,
      "total_recoverable_heat_kwh": 166518.7200000001,
      "unrecoverable_heat_kwh": 72688.96000000005,
      "internal_reuse_kwh": 14960.0,
      "transferred_heat_sent_kwh": 60440.55429501722,
      "transferred_heat_delivered_kwh": 58944.0,
      "transfer_losses_kwh": 1496.554295017236,
      "storage_charged_kwh": 19525.111056005477,
      "storage_discharged_kwh": 0.0,
      "storage_losses_kwh": 3275.111056005451,
      "storage_net_delta_kwh": 16250.0,
      "orc_thermal_input_kwh": 69734.76956252118,
      "electricity_generated_kwh": 11604.27611939293,
      "orc_rejected_heat_kwh": 58130.49344312826,
      "rejected_heat_kwh": 1858.2850864561335,
      "conservation_residual_kwh": 8.731149137020111e-11,
      "is_balanced": true,
      "energy_savings_usd": 5087.713134327152,
      "co2_avoided_kg": 21480.80425372682
    },
    "allocations": [
      {
        "id": "16a3c2c9-8d67-4cdb-bebb-194212d41846",
        "source_id": "22222222-2222-4222-8222-222222222201",
        "source_factory_id": "11111111-1111-4111-8111-111111111101",
        "target_type": "thermal_storage",
        "target_id": "44444444-4444-4444-8444-444444444401",
        "target_factory_id": null,
        "allocated_power_kw": 480.93557499739535,
        "allocated_energy_kwh": 11542.453799937488,
        "source_temp_c": 340.0,
        "delivered_temp_c": 280.0000000000002,
        "transfer_loss_kw": 0.0,
        "distance_m": 134.16407864998737,
        "priority_score": 0.7
      },
      {
        "id": "eb5cf1a3-198f-4eb1-9d64-d82c676a701a",
        "source_id": "22222222-2222-4222-8222-222222222202",
        "source_factory_id": "11111111-1111-4111-8111-111111111101",
        "target_type": "thermal_storage",
        "target_id": "44444444-4444-4444-8444-444444444401",
        "target_factory_id": null,
        "allocated_power_kw": 311.97265026160073,
        "allocated_energy_kwh": 7487.343606278418,
        "source_temp_c": 265.0,
        "delivered_temp_c": 280.0000000000004,
        "transfer_loss_kw": 0.0,
        "distance_m": 134.16407864998737,
        "priority_score": 0.7
      },
      {
        "id": "fa034b4c-85dd-4c8e-bec3-fdb91017099c",
        "source_id": "22222222-2222-4222-8222-222222222201",
        "source_factory_id": "11111111-1111-4111-8111-111111111101",
        "target_type": "rejected",
        "target_id": null,
        "target_factory_id": null,
        "allocated_power_kw": 43.626500759634986,
        "allocated_energy_kwh": 1047.0360182312397,
        "source_temp_c": 340.0,
        "delivered_temp_c": 28.0,
        "transfer_loss_kw": 0.0,
        "distance_m": 0.0,
        "priority_score": 0.0
      },
      {
        "id": "46773168-935f-4929-bf33-09d10b62ded9",
        "source_id": "22222222-2222-4222-8222-222222222202",
        "source_factory_id": "11111111-1111-4111-8111-111111111101",
        "target_type": "rejected",
        "target_id": null,
        "target_factory_id": null,
        "allocated_power_kw": 28.349469539831905,
        "allocated_energy_kwh": 680.3872689559657,
        "source_temp_c": 265.0,
        "delivered_temp_c": 28.0,
        "transfer_loss_kw": 0.0,
        "distance_m": 0.0,
        "priority_score": 0.0
      },
      {
        "id": "57ab610c-fdb4-47d1-bb52-c3123fbea302",
        "source_id": "22222222-2222-4222-8222-222222222201",
        "source_factory_id": "11111111-1111-4111-8111-111111111101",
        "target_type": "orc_unit",
        "target_id": "55555555-5555-4555-8555-555555555501",
        "target_factory_id": null,
        "allocated_power_kw": 866.5101032812244,
        "allocated_energy_kwh": 20796.242478749384,
        "source_temp_c": 340.0,
        "delivered_temp_c": 299.643935422774,
        "transfer_loss_kw": 0.0,
        "distance_m": 151.82226450688975,
        "priority_score": 0.6
      },
      {
        "id": "67d8bb3b-a9dc-49e4-b41b-a788097fc1eb",
        "source_id": "22222222-2222-4222-8222-222222222202",
        "source_factory_id": "11111111-1111-4111-8111-111111111101",
        "target_type": "orc_unit",
        "target_id": "55555555-5555-4555-8555-555555555501",
        "target_factory_id": null,
        "allocated_power_kw": 1310.1578801985677,
        "allocated_energy_kwh": 31443.789124765623,
        "source_temp_c": 265.0,
        "delivered_temp_c": 295.7950613637684,
        "transfer_loss_kw": 0.0,
        "distance_m": 151.82226450688975,
        "priority_score": 0.6
      },
      {
        "id": "474c751d-e80b-4609-ab94-943929f0cc36",
        "source_id": "22222222-2222-4222-8222-222222222201",
        "source_factory_id": "11111111-1111-4111-8111-111111111101",
        "target_type": "factory_transfer",
        "target_id": "33333333-3333-4333-8333-333333333304",
        "target_factory_id": "11111111-1111-4111-8111-111111111104",
        "allocated_power_kw": 32.463268466044546,
        "allocated_energy_kwh": 779.118443185069,
        "source_temp_c": 340.0,
        "delivered_temp_c": 333.769269384735,
        "transfer_loss_kw": 1.2966017993778802,
        "distance_m": 266.27053911388697,
        "priority_score": 0.9600594191329169
      },
      {
        "id": "340d906c-e8d8-46c1-848e-420a218c3c7f",
        "source_id": "22222222-2222-4222-8222-222222222201",
        "source_factory_id": "11111111-1111-4111-8111-111111111101",
        "target_type": "factory_transfer",
        "target_id": "33333333-3333-4333-8333-333333333305",
        "target_factory_id": "11111111-1111-4111-8111-111111111104",
        "allocated_power_kw": 45.83049665794525,
        "allocated_energy_kwh": 1099.931919790686,
        "source_temp_c": 340.0,
        "delivered_temp_c": 333.769269384735,
        "transfer_loss_kw": 1.8304966579452426,
        "distance_m": 266.27053911388697,
        "priority_score": 0.8100594191329169
      },
      {
        "id": "cdfdb493-e1f6-415d-8912-f033fef3431d",
        "source_id": "22222222-2222-4222-8222-222222222203",
        "source_factory_id": "11111111-1111-4111-8111-111111111102",
        "target_type": "internal_reuse",
        "target_id": "33333333-3333-4333-8333-333333333301",
        "target_factory_id": "11111111-1111-4111-8111-111111111102",
        "allocated_power_kw": 623.3333333333334,
        "allocated_energy_kwh": 14960.0,
        "source_temp_c": 460.0,
        "delivered_temp_c": 460.0,
        "transfer_loss_kw": 0.0,
        "distance_m": 0.0,
        "priority_score": 1.0
      },
      {
        "id": "390be9f3-d89f-441d-ad94-34ba5fcf42ee",
        "source_id": "22222222-2222-4222-8222-222222222201",
        "source_factory_id": "11111111-1111-4111-8111-111111111101",
        "target_type": "factory_transfer",
        "target_id": "33333333-3333-4333-8333-333333333302",
        "target_factory_id": "11111111-1111-4111-8111-111111111103",
        "allocated_power_kw": 764.777735392705,
        "allocated_energy_kwh": 18354.665649424922,
        "source_temp_c": 340.0,
        "delivered_temp_c": 336.3056891034998,
        "transfer_loss_kw": 18.111068726038514,
        "distance_m": 157.87653403846943,
        "priority_score": 0.9763185198942296
      },
      {
        "id": "7cdc860c-9685-4055-92de-ecfad66081f6",
        "source_id": "22222222-2222-4222-8222-222222222203",
        "source_factory_id": "11111111-1111-4111-8111-111111111102",
        "target_type": "factory_transfer",
        "target_id": "33333333-3333-4333-8333-333333333304",
        "target_factory_id": "11111111-1111-4111-8111-111111111104",
        "allocated_power_kw": 479.453325267176,
        "allocated_energy_kwh": 11506.879806412224,
        "source_temp_c": 460.0,
        "delivered_temp_c": 454.61487047509536,
        "transfer_loss_kw": 11.953325267175897,
        "distance_m": 166.20770138594662,
        "priority_score": 0.975068844792108
      },
      {
        "id": "c08ff70e-b82f-49bc-af9d-d9154c05bf88",
        "source_id": "22222222-2222-4222-8222-222222222203",
        "source_factory_id": "11111111-1111-4111-8111-111111111102",
        "target_type": "factory_transfer",
        "target_id": "33333333-3333-4333-8333-333333333305",
        "target_factory_id": "11111111-1111-4111-8111-111111111104",
        "allocated_power_kw": 619.1716747328238,
        "allocated_energy_kwh": 14860.120193587773,
        "source_temp_c": 460.0,
        "delivered_temp_c": 454.61487047509524,
        "transfer_loss_kw": 15.436665123094466,
        "distance_m": 166.20770138594662,
        "priority_score": 0.825068844792108
      },
      {
        "id": "b1b18d05-a76c-4e7c-9e4e-7898af734280",
        "source_id": "22222222-2222-4222-8222-222222222204",
        "source_factory_id": "11111111-1111-4111-8111-111111111102",
        "target_type": "factory_transfer",
        "target_id": "33333333-3333-4333-8333-333333333305",
        "target_factory_id": "11111111-1111-4111-8111-111111111104",
        "allocated_power_kw": 57.70360799730681,
        "allocated_energy_kwh": 1384.8865919353634,
        "source_temp_c": 290.0,
        "delivered_temp_c": 286.7340186677662,
        "transfer_loss_kw": 1.438617607036215,
        "distance_m": 166.20770138594662,
        "priority_score": 0.825068844792108
      },
      {
        "id": "6fae150d-1492-483d-9464-042f2c79a958",
        "source_id": "22222222-2222-4222-8222-222222222201",
        "source_factory_id": "11111111-1111-4111-8111-111111111101",
        "target_type": "factory_transfer",
        "target_id": "33333333-3333-4333-8333-333333333303",
        "target_factory_id": "11111111-1111-4111-8111-111111111103",
        "allocated_power_kw": 518.9563204450498,
        "allocated_energy_kwh": 12454.951690681195,
        "source_temp_c": 340.0,
        "delivered_temp_c": 336.3056891034999,
        "transfer_loss_kw": 12.289653778383274,
        "distance_m": 157.87653403846943,
        "priority_score": 0.8263185198942296
      },
      {
        "id": "7f451a11-aea3-4ceb-9517-5f1749bd5eba",
        "source_id": "22222222-2222-4222-8222-222222222204",
        "source_factory_id": "11111111-1111-4111-8111-111111111102",
        "target_type": "thermal_storage",
        "target_id": "44444444-4444-4444-8444-444444444401",
        "target_factory_id": null,
        "allocated_power_kw": 19.25321499220065,
        "allocated_energy_kwh": 462.0771598128156,
        "source_temp_c": 290.0,
        "delivered_temp_c": 280.00000000000006,
        "transfer_loss_kw": 0.0,
        "distance_m": 141.50971698084905,
        "priority_score": 0.7
      },
      {
        "id": "17e50cf1-7016-46cb-95f7-ca911af5de8f",
        "source_id": "22222222-2222-4222-8222-222222222204",
        "source_factory_id": "11111111-1111-4111-8111-111111111102",
        "target_type": "orc_unit",
        "target_id": "55555555-5555-4555-8555-555555555501",
        "target_factory_id": null,
        "allocated_power_kw": 660.4335979013172,
        "allocated_energy_kwh": 15850.406349631612,
        "source_temp_c": 290.0,
        "delivered_temp_c": 293.69155312143886,
        "transfer_loss_kw": 0.0,
        "distance_m": 112.36102527122117,
        "priority_score": 0.6
      },
      {
        "id": "9d6d2337-612a-4004-8401-6c5d82d4aaa8",
        "source_id": "22222222-2222-4222-8222-222222222203",
        "source_factory_id": "11111111-1111-4111-8111-111111111102",
        "target_type": "thermal_storage",
        "target_id": "44444444-4444-4444-8444-444444444401",
        "target_factory_id": null,
        "allocated_power_kw": 1.38485374902999,
        "allocated_energy_kwh": 33.23648997671976,
        "source_temp_c": 460.0,
        "delivered_temp_c": 280.0,
        "transfer_loss_kw": 0.0,
        "distance_m": 141.50971698084905,
        "priority_score": 0.7
      },
      {
        "id": "41931584-75e2-4e6b-9918-678eb412e1ea",
        "source_id": "22222222-2222-4222-8222-222222222203",
        "source_factory_id": "11111111-1111-4111-8111-111111111102",
        "target_type": "orc_unit",
        "target_id": "55555555-5555-4555-8555-555555555501",
        "target_factory_id": null,
        "allocated_power_kw": 68.5138170572732,
        "allocated_energy_kwh": 1644.3316093745568,
        "source_temp_c": 460.0,
        "delivered_temp_c": 345.92840571988353,
        "transfer_loss_kw": 0.0,
        "distance_m": 112.36102527122117,
        "priority_score": 0.6
      },
      {
        "id": "ea55cf52-27f9-4374-8433-2c7ca4ed7b30",
        "source_id": "22222222-2222-4222-8222-222222222203",
        "source_factory_id": "11111111-1111-4111-8111-111111111102",
        "target_type": "rejected",
        "target_id": null,
        "target_factory_id": null,
        "allocated_power_kw": 3.342995860363468,
        "allocated_energy_kwh": 80.23190064872324,
        "source_temp_c": 460.0,
        "delivered_temp_c": 28.0,
        "transfer_loss_kw": 0.0,
        "distance_m": 0.0,
        "priority_score": 0.0
      },
      {
        "id": "e7920dd3-c51b-48c1-b2cc-3caae8aa784e",
        "source_id": "22222222-2222-4222-8222-222222222204",
        "source_factory_id": "11111111-1111-4111-8111-111111111102",
        "target_type": "rejected",
        "target_id": null,
        "target_factory_id": null,
        "allocated_power_kw": 2.1095791091752005,
        "allocated_energy_kwh": 50.62989862020481,
        "source_temp_c": 290.0,
        "delivered_temp_c": 28.0,
        "transfer_loss_kw": 0.0,
        "distance_m": 0.0,
        "priority_score": 0.0
      }
    ],
    "transfers": [
      {
        "id": "78255f2d-ca15-4d00-90c0-da9f0d457490",
        "source_factory_id": "11111111-1111-4111-8111-111111111101",
        "destination_factory_id": "11111111-1111-4111-8111-111111111104",
        "source_id": "22222222-2222-4222-8222-222222222201",
        "demand_id": "33333333-3333-4333-8333-333333333304",
        "sent_power_kw": 32.463268466044546,
        "delivered_power_kw": 31.166666666666668,
        "pipe_loss_kw": 1.2966017993778802,
        "sent_energy_kwh": 779.1184431850692,
        "delivered_energy_kwh": 748.0,
        "pipe_loss_kwh": 31.118443185069125,
        "distance_m": 266.27053911388697,
        "supply_temp_c": 340.0,
        "delivery_temp_c": 333.769269384735,
        "status": "active"
      },
      {
        "id": "1ab526e5-65c5-475a-a34f-f345922f0e59",
        "source_factory_id": "11111111-1111-4111-8111-111111111101",
        "destination_factory_id": "11111111-1111-4111-8111-111111111104",
        "source_id": "22222222-2222-4222-8222-222222222201",
        "demand_id": "33333333-3333-4333-8333-333333333305",
        "sent_power_kw": 45.83049665794525,
        "delivered_power_kw": 44.0,
        "pipe_loss_kw": 1.8304966579452426,
        "sent_energy_kwh": 1099.931919790686,
        "delivered_energy_kwh": 1056.0,
        "pipe_loss_kwh": 43.931919790685825,
        "distance_m": 266.27053911388697,
        "supply_temp_c": 340.0,
        "delivery_temp_c": 333.769269384735,
        "status": "active"
      },
      {
        "id": "7df74c73-cc16-4de3-a423-a5f005b47fbc",
        "source_factory_id": "11111111-1111-4111-8111-111111111101",
        "destination_factory_id": "11111111-1111-4111-8111-111111111103",
        "source_id": "22222222-2222-4222-8222-222222222201",
        "demand_id": "33333333-3333-4333-8333-333333333302",
        "sent_power_kw": 764.777735392705,
        "delivered_power_kw": 746.6666666666666,
        "pipe_loss_kw": 18.111068726038514,
        "sent_energy_kwh": 18354.665649424922,
        "delivered_energy_kwh": 17920.0,
        "pipe_loss_kwh": 434.66564942492437,
        "distance_m": 157.87653403846943,
        "supply_temp_c": 340.0,
        "delivery_temp_c": 336.3056891034998,
        "status": "active"
      },
      {
        "id": "640c0985-b161-4672-a686-f7813ff0e5fb",
        "source_factory_id": "11111111-1111-4111-8111-111111111102",
        "destination_factory_id": "11111111-1111-4111-8111-111111111104",
        "source_id": "22222222-2222-4222-8222-222222222203",
        "demand_id": "33333333-3333-4333-8333-333333333304",
        "sent_power_kw": 479.453325267176,
        "delivered_power_kw": 467.5,
        "pipe_loss_kw": 11.953325267175897,
        "sent_energy_kwh": 11506.879806412224,
        "delivered_energy_kwh": 11220.0,
        "pipe_loss_kwh": 286.8798064122215,
        "distance_m": 166.20770138594662,
        "supply_temp_c": 460.0,
        "delivery_temp_c": 454.6148704750953,
        "status": "active"
      },
      {
        "id": "e9e8de7a-1758-47d7-95aa-9064eade866a",
        "source_factory_id": "11111111-1111-4111-8111-111111111102",
        "destination_factory_id": "11111111-1111-4111-8111-111111111104",
        "source_id": "22222222-2222-4222-8222-222222222203",
        "demand_id": "33333333-3333-4333-8333-333333333305",
        "sent_power_kw": 619.1716747328238,
        "delivered_power_kw": 603.7350096097294,
        "pipe_loss_kw": 15.436665123094466,
        "sent_energy_kwh": 14860.12019358777,
        "delivered_energy_kwh": 14489.640230633506,
        "pipe_loss_kwh": 370.4799629542672,
        "distance_m": 166.20770138594662,
        "supply_temp_c": 460.0,
        "delivery_temp_c": 454.6148704750953,
        "status": "active"
      },
      {
        "id": "26644a3b-f464-4412-9c3a-2822bde796a1",
        "source_factory_id": "11111111-1111-4111-8111-111111111102",
        "destination_factory_id": "11111111-1111-4111-8111-111111111104",
        "source_id": "22222222-2222-4222-8222-222222222204",
        "demand_id": "33333333-3333-4333-8333-333333333305",
        "sent_power_kw": 57.70360799730681,
        "delivered_power_kw": 56.26499039027061,
        "pipe_loss_kw": 1.438617607036215,
        "sent_energy_kwh": 1384.8865919353634,
        "delivered_energy_kwh": 1350.3597693664947,
        "pipe_loss_kwh": 34.526822568869164,
        "distance_m": 166.20770138594662,
        "supply_temp_c": 290.0,
        "delivery_temp_c": 286.7340186677661,
        "status": "active"
      },
      {
        "id": "018fab3f-3ca6-4ce0-875f-223a59d408df",
        "source_factory_id": "11111111-1111-4111-8111-111111111101",
        "destination_factory_id": "11111111-1111-4111-8111-111111111103",
        "source_id": "22222222-2222-4222-8222-222222222201",
        "demand_id": "33333333-3333-4333-8333-333333333303",
        "sent_power_kw": 518.9563204450498,
        "delivered_power_kw": 506.6666666666667,
        "pipe_loss_kw": 12.289653778383274,
        "sent_energy_kwh": 12454.951690681195,
        "delivered_energy_kwh": 12160.0,
        "pipe_loss_kwh": 294.95169068119856,
        "distance_m": 157.87653403846943,
        "supply_temp_c": 340.0,
        "delivery_temp_c": 336.3056891034998,
        "status": "active"
      }
    ],
    "storage_state": {
      "storage_id": "44444444-4444-4444-8444-444444444401",
      "initial_energy_kwh": 7500.0,
      "final_energy_kwh": 23750.0,
      "fill_pct": 95.0,
      "total_charged_kwh": 19525.111056005477,
      "total_discharged_kwh": 0.0,
      "total_losses_kwh": 3275.111056005451
    },
    "orc_state": {
      "orc_id": "55555555-5555-4555-8555-555555555501",
      "operating_status": "generating",
      "thermal_input_kwh": 69734.76956252118,
      "net_electricity_kwh": 11604.27611939293,
      "rejected_heat_kwh": 58130.49344312826,
      "average_efficiency_pct": 16.640588607651505
    },
    "timestep_series": [
      {
        "hour_index": 0,
        "recoverable_heat_kwh": 4403.58,
        "internal_reuse_kwh": 0.0,
        "transferred_heat_kwh": 0.0,
        "storage_soc_pct": 44.92,
        "electricity_generated_kwh": 0.0,
        "rejected_heat_kwh": 403.58000000000015
      },
      {
        "hour_index": 1,
        "recoverable_heat_kwh": 4403.58,
        "internal_reuse_kwh": 0.0,
        "transferred_heat_kwh": 0.0,
        "storage_soc_pct": 59.780319999999996,
        "electricity_generated_kwh": 0.0,
        "rejected_heat_kwh": 403.58000000000015
      },
      {
        "hour_index": 2,
        "recoverable_heat_kwh": 4403.58,
        "internal_reuse_kwh": 0.0,
        "transferred_heat_kwh": 0.0,
        "storage_soc_pct": 74.58119872,
        "electricity_generated_kwh": 0.0,
        "rejected_heat_kwh": 403.58000000000015
      },
      {
        "hour_index": 3,
        "recoverable_heat_kwh": 4403.58,
        "internal_reuse_kwh": 0.0,
        "transferred_heat_kwh": 0.0,
        "storage_soc_pct": 89.32287392512,
        "electricity_generated_kwh": 0.0,
        "rejected_heat_kwh": 403.58000000000015
      },
      {
        "hour_index": 4,
        "recoverable_heat_kwh": 4403.58,
        "internal_reuse_kwh": 0.0,
        "transferred_heat_kwh": 0.0,
        "storage_soc_pct": 95.0,
        "electricity_generated_kwh": 454.5499119157096,
        "rejected_heat_kwh": 0.0
      },
      {
        "hour_index": 5,
        "recoverable_heat_kwh": 4403.58,
        "internal_reuse_kwh": 0.0,
        "transferred_heat_kwh": 1879.050362975755,
        "storage_soc_pct": 95.0,
        "electricity_generated_kwh": 388.86501236556325,
        "rejected_heat_kwh": 0.0
      },
      {
        "hour_index": 6,
        "recoverable_heat_kwh": 8205.63,
        "internal_reuse_kwh": 935.0,
        "transferred_heat_kwh": 3775.726856552323,
        "storage_soc_pct": 95.0,
        "electricity_generated_kwh": 561.7505221107217,
        "rejected_heat_kwh": 0.0
      },
      {
        "hour_index": 7,
        "recoverable_heat_kwh": 8205.63,
        "internal_reuse_kwh": 935.0,
        "transferred_heat_kwh": 3775.726856552323,
        "storage_soc_pct": 95.0,
        "electricity_generated_kwh": 561.7505221107217,
        "rejected_heat_kwh": 0.0
      },
      {
        "hour_index": 8,
        "recoverable_heat_kwh": 8205.63,
        "internal_reuse_kwh": 935.0,
        "transferred_heat_kwh": 3775.726856552323,
        "storage_soc_pct": 95.0,
        "electricity_generated_kwh": 561.7505221107217,
        "rejected_heat_kwh": 0.0
      },
      {
        "hour_index": 9,
        "recoverable_heat_kwh": 8205.63,
        "internal_reuse_kwh": 935.0,
        "transferred_heat_kwh": 3775.726856552323,
        "storage_soc_pct": 95.0,
        "electricity_generated_kwh": 561.7505221107217,
        "rejected_heat_kwh": 0.0
      },
      {
        "hour_index": 10,
        "recoverable_heat_kwh": 8205.63,
        "internal_reuse_kwh": 935.0,
        "transferred_heat_kwh": 3775.726856552323,
        "storage_soc_pct": 95.0,
        "electricity_generated_kwh": 561.7505221107217,
        "rejected_heat_kwh": 0.0
      },
      {
        "hour_index": 11,
        "recoverable_heat_kwh": 8205.63,
        "internal_reuse_kwh": 935.0,
        "transferred_heat_kwh": 3775.726856552323,
        "storage_soc_pct": 95.0,
        "electricity_generated_kwh": 561.7505221107217,
        "rejected_heat_kwh": 0.0
      },
      {
        "hour_index": 12,
        "recoverable_heat_kwh": 8205.63,
        "internal_reuse_kwh": 935.0,
        "transferred_heat_kwh": 3775.726856552323,
        "storage_soc_pct": 95.0,
        "electricity_generated_kwh": 561.7505221107217,
        "rejected_heat_kwh": 0.0
      },
      {
        "hour_index": 13,
        "recoverable_heat_kwh": 8205.63,
        "internal_reuse_kwh": 935.0,
        "transferred_heat_kwh": 3775.726856552323,
        "storage_soc_pct": 95.0,
        "electricity_generated_kwh": 561.7505221107217,
        "rejected_heat_kwh": 0.0
      },
      {
        "hour_index": 14,
        "recoverable_heat_kwh": 8205.63,
        "internal_reuse_kwh": 935.0,
        "transferred_heat_kwh": 3775.726856552323,
        "storage_soc_pct": 95.0,
        "electricity_generated_kwh": 561.7505221107217,
        "rejected_heat_kwh": 0.0
      },
      {
        "hour_index": 15,
        "recoverable_heat_kwh": 8205.63,
        "internal_reuse_kwh": 935.0,
        "transferred_heat_kwh": 3775.726856552323,
        "storage_soc_pct": 95.0,
        "electricity_generated_kwh": 561.7505221107217,
        "rejected_heat_kwh": 0.0
      },
      {
        "hour_index": 16,
        "recoverable_heat_kwh": 8205.63,
        "internal_reuse_kwh": 935.0,
        "transferred_heat_kwh": 3775.726856552323,
        "storage_soc_pct": 95.0,
        "electricity_generated_kwh": 561.7505221107217,
        "rejected_heat_kwh": 0.0
      },
      {
        "hour_index": 17,
        "recoverable_heat_kwh": 8205.63,
        "internal_reuse_kwh": 935.0,
        "transferred_heat_kwh": 3775.726856552323,
        "storage_soc_pct": 95.0,
        "electricity_generated_kwh": 561.7505221107217,
        "rejected_heat_kwh": 0.0
      },
      {
        "hour_index": 18,
        "recoverable_heat_kwh": 8205.63,
        "internal_reuse_kwh": 935.0,
        "transferred_heat_kwh": 3775.726856552323,
        "storage_soc_pct": 95.0,
        "electricity_generated_kwh": 561.7505221107217,
        "rejected_heat_kwh": 0.0
      },
      {
        "hour_index": 19,
        "recoverable_heat_kwh": 8205.63,
        "internal_reuse_kwh": 935.0,
        "transferred_heat_kwh": 3775.726856552323,
        "storage_soc_pct": 95.0,
        "electricity_generated_kwh": 561.7505221107217,
        "rejected_heat_kwh": 0.0
      },
      {
        "hour_index": 20,
        "recoverable_heat_kwh": 8205.63,
        "internal_reuse_kwh": 935.0,
        "transferred_heat_kwh": 3775.726856552323,
        "storage_soc_pct": 95.0,
        "electricity_generated_kwh": 561.7505221107217,
        "rejected_heat_kwh": 0.0
      },
      {
        "hour_index": 21,
        "recoverable_heat_kwh": 8205.63,
        "internal_reuse_kwh": 935.0,
        "transferred_heat_kwh": 1925.6010837566328,
        "storage_soc_pct": 95.0,
        "electricity_generated_kwh": 869.5,
        "rejected_heat_kwh": 243.9650864561329
      },
      {
        "hour_index": 22,
        "recoverable_heat_kwh": 4403.58,
        "internal_reuse_kwh": 0.0,
        "transferred_heat_kwh": 0.0,
        "storage_soc_pct": 95.0,
        "electricity_generated_kwh": 732.5516817254141,
        "rejected_heat_kwh": 0.0
      },
      {
        "hour_index": 23,
        "recoverable_heat_kwh": 4403.58,
        "internal_reuse_kwh": 0.0,
        "transferred_heat_kwh": 0.0,
        "storage_soc_pct": 95.0,
        "electricity_generated_kwh": 732.5516817254141,
        "rejected_heat_kwh": 0.0
      }
    ],
    "visualization": {
      "simulation_id": "cc3effe4-1da3-4c08-90ab-a819d13e817b",
      "timestamp": "2026-12-11T15:43:11.383886Z",
      "storage_fill_pct": 95.0,
      "storage_energy_kwh": 23750.0,
      "storage_coordinates": {
        "x_m": 0.0,
        "y_m": 0.0,
        "z_m": 0.0,
        "latitude": 23.0222,
        "longitude": 72.5728
      },
      "orc_operating_status": "generating",
      "orc_electrical_output_kw": 483.51150497470536,
      "orc_coordinates": {
        "x_m": 25.0,
        "y_m": 0.0,
        "z_m": -15.0,
        "latitude": 23.0224,
        "longitude": 72.5731
      },
      "factories": [
        {
          "factory_id": "11111111-1111-4111-8111-111111111101",
          "name": "Atlas Cement Works (Simulated)",
          "factory_type": "cement",
          "coordinates": {
            "x_m": -120.0,
            "y_m": 0.0,
            "z_m": -60.0,
            "latitude": 23.0225,
            "longitude": 72.5714
          },
          "waste_heat_kw": 6302.920000000001,
          "demand_kw": 0.0,
          "status": "active"
        },
        {
          "factory_id": "11111111-1111-4111-8111-111111111102",
          "name": "Vulcan Electric Steel Mill (Simulated)",
          "factory_type": "steel",
          "coordinates": {
            "x_m": 120.0,
            "y_m": 0.0,
            "z_m": -75.0,
            "latitude": 23.0241,
            "longitude": 72.5742
          },
          "waste_heat_kw": 3664.066666666667,
          "demand_kw": 623.3333333333334,
          "status": "active"
        },
        {
          "factory_id": "11111111-1111-4111-8111-111111111103",
          "name": "LoomCraft Textile Finishing (Simulated)",
          "factory_type": "textile",
          "coordinates": {
            "x_m": -90.0,
            "y_m": 0.0,
            "z_m": 95.0,
            "latitude": 23.0209,
            "longitude": 72.5718
          },
          "waste_heat_kw": 0.0,
          "demand_kw": 1253.3333333333333,
          "status": "active"
        },
        {
          "factory_id": "11111111-1111-4111-8111-111111111104",
          "name": "HarvestFresh Food Processing (Simulated)",
          "factory_type": "food_processing",
          "coordinates": {
            "x_m": 100.0,
            "y_m": 0.0,
            "z_m": 90.0,
            "latitude": 23.0211,
            "longitude": 72.5739
          },
          "waste_heat_kw": 0.0,
          "demand_kw": 1202.6666666666667,
          "status": "active"
        }
      ],
      "flows": [
        {
          "flow_id": "bcece8d6-1609-44d9-b53a-1f25442c05bc",
          "source_factory_id": "11111111-1111-4111-8111-111111111101",
          "destination_factory_id": null,
          "destination_entity_id": "44444444-4444-4444-8444-444444444401",
          "heat_flow_power_kw": 792.9082252589983,
          "flow_type": "to_storage",
          "flow_status": "active",
          "source_coordinates": {
            "x_m": -120.0,
            "y_m": 0.0,
            "z_m": -60.0,
            "latitude": 23.0225,
            "longitude": 72.5714
          },
          "destination_coordinates": {
            "x_m": 0.0,
            "y_m": 0.0,
            "z_m": 0.0,
            "latitude": 23.0222,
            "longitude": 72.5728
          },
          "temperature_c": 310.49097483888795
        },
        {
          "flow_id": "1682a1a7-c0f2-4710-878d-07cb5376fae0",
          "source_factory_id": "11111111-1111-4111-8111-111111111101",
          "destination_factory_id": null,
          "destination_entity_id": null,
          "heat_flow_power_kw": 71.9759702994669,
          "flow_type": "rejected",
          "flow_status": "active",
          "source_coordinates": {
            "x_m": -120.0,
            "y_m": 0.0,
            "z_m": -60.0,
            "latitude": 23.0225,
            "longitude": 72.5714
          },
          "destination_coordinates": {
            "x_m": -120.0,
            "y_m": 35.0,
            "z_m": -60.0,
            "latitude": null,
            "longitude": null
          },
          "temperature_c": 310.4594435248184
        },
        {
          "flow_id": "83067bb1-9dcd-49fe-958c-89318641c0d5",
          "source_factory_id": "11111111-1111-4111-8111-111111111101",
          "destination_factory_id": null,
          "destination_entity_id": "55555555-5555-4555-8555-555555555501",
          "heat_flow_power_kw": 2176.6679834797924,
          "flow_type": "to_orc",
          "flow_status": "active",
          "source_coordinates": {
            "x_m": -120.0,
            "y_m": 0.0,
            "z_m": -60.0,
            "latitude": 23.0225,
            "longitude": 72.5714
          },
          "destination_coordinates": {
            "x_m": 25.0,
            "y_m": 0.0,
            "z_m": -15.0,
            "latitude": 23.0224,
            "longitude": 72.5731
          },
          "temperature_c": 294.85676191285563
        },
        {
          "flow_id": "a413d015-3f40-4c1f-bd77-b7c736a62494",
          "source_factory_id": "11111111-1111-4111-8111-111111111101",
          "destination_factory_id": "11111111-1111-4111-8111-111111111104",
          "destination_entity_id": "33333333-3333-4333-8333-333333333304",
          "heat_flow_power_kw": 32.463268466044546,
          "flow_type": "inter_factory_transfer",
          "flow_status": "active",
          "source_coordinates": {
            "x_m": -120.0,
            "y_m": 0.0,
            "z_m": -60.0,
            "latitude": 23.0225,
            "longitude": 72.5714
          },
          "destination_coordinates": {
            "x_m": 100.0,
            "y_m": 0.0,
            "z_m": 90.0,
            "latitude": 23.0211,
            "longitude": 72.5739
          },
          "temperature_c": 340.0
        },
        {
          "flow_id": "651392b4-f70a-45af-bb45-18d4f9d34a21",
          "source_factory_id": "11111111-1111-4111-8111-111111111101",
          "destination_factory_id": "11111111-1111-4111-8111-111111111104",
          "destination_entity_id": "33333333-3333-4333-8333-333333333305",
          "heat_flow_power_kw": 45.83049665794525,
          "flow_type": "inter_factory_transfer",
          "flow_status": "active",
          "source_coordinates": {
            "x_m": -120.0,
            "y_m": 0.0,
            "z_m": -60.0,
            "latitude": 23.0225,
            "longitude": 72.5714
          },
          "destination_coordinates": {
            "x_m": 100.0,
            "y_m": 0.0,
            "z_m": 90.0,
            "latitude": 23.0211,
            "longitude": 72.5739
          },
          "temperature_c": 340.0
        },
        {
          "flow_id": "c2a32a11-4489-49a3-aa7d-38dafa84d144",
          "source_factory_id": "11111111-1111-4111-8111-111111111102",
          "destination_factory_id": "11111111-1111-4111-8111-111111111102",
          "destination_entity_id": "33333333-3333-4333-8333-333333333301",
          "heat_flow_power_kw": 623.3333333333334,
          "flow_type": "internal_reuse",
          "flow_status": "active",
          "source_coordinates": {
            "x_m": 120.0,
            "y_m": 0.0,
            "z_m": -75.0,
            "latitude": 23.0241,
            "longitude": 72.5742
          },
          "destination_coordinates": {
            "x_m": 120.0,
            "y_m": 0.0,
            "z_m": -75.0,
            "latitude": 23.0241,
            "longitude": 72.5742
          },
          "temperature_c": 460.0
        },
        {
          "flow_id": "c611dbe7-20d9-4eb3-9299-4b2ec22385d3",
          "source_factory_id": "11111111-1111-4111-8111-111111111101",
          "destination_factory_id": "11111111-1111-4111-8111-111111111103",
          "destination_entity_id": "33333333-3333-4333-8333-333333333302",
          "heat_flow_power_kw": 764.777735392705,
          "flow_type": "inter_factory_transfer",
          "flow_status": "active",
          "source_coordinates": {
            "x_m": -120.0,
            "y_m": 0.0,
            "z_m": -60.0,
            "latitude": 23.0225,
            "longitude": 72.5714
          },
          "destination_coordinates": {
            "x_m": -90.0,
            "y_m": 0.0,
            "z_m": 95.0,
            "latitude": 23.0209,
            "longitude": 72.5718
          },
          "temperature_c": 340.0000000000001
        },
        {
          "flow_id": "b82b1391-8c47-4224-8d02-2505f2947925",
          "source_factory_id": "11111111-1111-4111-8111-111111111102",
          "destination_factory_id": "11111111-1111-4111-8111-111111111104",
          "destination_entity_id": "33333333-3333-4333-8333-333333333304",
          "heat_flow_power_kw": 479.453325267176,
          "flow_type": "inter_factory_transfer",
          "flow_status": "active",
          "source_coordinates": {
            "x_m": 120.0,
            "y_m": 0.0,
            "z_m": -75.0,
            "latitude": 23.0241,
            "longitude": 72.5742
          },
          "destination_coordinates": {
            "x_m": 100.0,
            "y_m": 0.0,
            "z_m": 90.0,
            "latitude": 23.0211,
            "longitude": 72.5739
          },
          "temperature_c": 459.99999999999994
        },
        {
          "flow_id": "396bf322-5c12-4275-afe3-2e6f2aa26ac4",
          "source_factory_id": "11111111-1111-4111-8111-111111111102",
          "destination_factory_id": "11111111-1111-4111-8111-111111111104",
          "destination_entity_id": "33333333-3333-4333-8333-333333333305",
          "heat_flow_power_kw": 676.8752827301307,
          "flow_type": "inter_factory_transfer",
          "flow_status": "active",
          "source_coordinates": {
            "x_m": 120.0,
            "y_m": 0.0,
            "z_m": -75.0,
            "latitude": 23.0241,
            "longitude": 72.5742
          },
          "destination_coordinates": {
            "x_m": 100.0,
            "y_m": 0.0,
            "z_m": 90.0,
            "latitude": 23.0211,
            "longitude": 72.5739
          },
          "temperature_c": 445.50750247523325
        },
        {
          "flow_id": "4dcb0bc9-c9d9-446b-a014-6cf06b90cd61",
          "source_factory_id": "11111111-1111-4111-8111-111111111101",
          "destination_factory_id": "11111111-1111-4111-8111-111111111103",
          "destination_entity_id": "33333333-3333-4333-8333-333333333303",
          "heat_flow_power_kw": 518.9563204450498,
          "flow_type": "inter_factory_transfer",
          "flow_status": "active",
          "source_coordinates": {
            "x_m": -120.0,
            "y_m": 0.0,
            "z_m": -60.0,
            "latitude": 23.0225,
            "longitude": 72.5714
          },
          "destination_coordinates": {
            "x_m": -90.0,
            "y_m": 0.0,
            "z_m": 95.0,
            "latitude": 23.0209,
            "longitude": 72.5718
          },
          "temperature_c": 340.00000000000006
        },
        {
          "flow_id": "2f78ef5c-b653-4cd7-951d-c83916f8b5ae",
          "source_factory_id": "11111111-1111-4111-8111-111111111102",
          "destination_factory_id": null,
          "destination_entity_id": "44444444-4444-4444-8444-444444444401",
          "heat_flow_power_kw": 20.638068741230644,
          "flow_type": "to_storage",
          "flow_status": "active",
          "source_coordinates": {
            "x_m": 120.0,
            "y_m": 0.0,
            "z_m": -75.0,
            "latitude": 23.0241,
            "longitude": 72.5742
          },
          "destination_coordinates": {
            "x_m": 0.0,
            "y_m": 0.0,
            "z_m": 0.0,
            "latitude": 23.0222,
            "longitude": 72.5728
          },
          "temperature_c": 301.4073240227545
        },
        {
          "flow_id": "7a0517b3-00bc-4d13-9f66-3729ac4e985b",
          "source_factory_id": "11111111-1111-4111-8111-111111111102",
          "destination_factory_id": null,
          "destination_entity_id": "55555555-5555-4555-8555-555555555501",
          "heat_flow_power_kw": 728.9474149585903,
          "flow_type": "to_orc",
          "flow_status": "active",
          "source_coordinates": {
            "x_m": 120.0,
            "y_m": 0.0,
            "z_m": -75.0,
            "latitude": 23.0241,
            "longitude": 72.5742
          },
          "destination_coordinates": {
            "x_m": 25.0,
            "y_m": 0.0,
            "z_m": -15.0,
            "latitude": 23.0224,
            "longitude": 72.5731
          },
          "temperature_c": 305.97831154994657
        },
        {
          "flow_id": "3acf8971-2098-4cad-a40d-7a0ed8c05b00",
          "source_factory_id": "11111111-1111-4111-8111-111111111102",
          "destination_factory_id": null,
          "destination_entity_id": null,
          "heat_flow_power_kw": 5.452574969538669,
          "flow_type": "rejected",
          "flow_status": "active",
          "source_coordinates": {
            "x_m": 120.0,
            "y_m": 0.0,
            "z_m": -75.0,
            "latitude": 23.0241,
            "longitude": 72.5742
          },
          "destination_coordinates": {
            "x_m": 120.0,
            "y_m": 35.0,
            "z_m": -75.0,
            "latitude": null,
            "longitude": null
          },
          "temperature_c": 394.22769048324943
        }
      ]
    }
  },
  "discharge": {
    "simulation_id": "d2ad72e3-b376-4099-b753-5fdb0a659a3f",
    "scenario_name": "Night Storage Discharge (Simulated)",
    "status": "completed",
    "created_at": "2026-12-11T15:43:11.386169Z",
    "settings": {
      "duration_hours": 24.0,
      "timestep_hours": 1.0,
      "ambient_temp_c": 28.0,
      "internal_reuse_priority_pct": 100.0,
      "pipe_loss_per_100m_pct": 1.5,
      "min_temp_approach_c": 15.0,
      "electricity_price_usd_per_kwh": 0.12,
      "fuel_price_usd_per_kwh_thermal": 0.05,
      "co2_emission_factor_kg_per_kwh_thermal": 0.22,
      "co2_emission_factor_kg_per_kwh_electric": 0.45,
      "optimization_mode": "rule_based"
    },
    "energy_balance": {
      "total_waste_heat_kwh": 0.0,
      "total_recoverable_heat_kwh": 0.0,
      "unrecoverable_heat_kwh": 0.0,
      "internal_reuse_kwh": 0.0,
      "transferred_heat_sent_kwh": 0.0,
      "transferred_heat_delivered_kwh": 0.0,
      "transfer_losses_kwh": 0.0,
      "storage_charged_kwh": 0.0,
      "storage_discharged_kwh": 4512.317692285296,
      "storage_losses_kwh": 487.6823077147044,
      "storage_net_delta_kwh": -5000.0,
      "orc_thermal_input_kwh": 0.0,
      "electricity_generated_kwh": 0.0,
      "orc_rejected_heat_kwh": 0.0,
      "rejected_heat_kwh": 0.0,
      "conservation_residual_kwh": 0.0,
      "is_balanced": true,
      "energy_savings_usd": 221.0443727578453,
      "co2_avoided_kg": 972.5952401345194
    },
    "allocations": [],
    "transfers": [],
    "storage_state": {
      "storage_id": "44444444-4444-4444-8444-444444444401",
      "initial_energy_kwh": 7500.0,
      "final_energy_kwh": 2500.0,
      "fill_pct": 10.0,
      "total_charged_kwh": 0.0,
      "total_discharged_kwh": 4512.317692285296,
      "total_losses_kwh": 487.6823077147044
    },
    "orc_state": {
      "orc_id": "55555555-5555-4555-8555-555555555501",
      "operating_status": "standby",
      "thermal_input_kwh": 0.0,
      "net_electricity_kwh": 0.0,
      "rejected_heat_kwh": 0.0,
      "average_efficiency_pct": 0.0
    },
    "timestep_series": [
      {
        "hour_index": 0,
        "recoverable_heat_kwh": 0.0,
        "internal_reuse_kwh": 0.0,
        "transferred_heat_kwh": 0.0,
        "storage_soc_pct": 29.880000000000003,
        "electricity_generated_kwh": 0.0,
        "rejected_heat_kwh": 0.0
      },
      {
        "hour_index": 1,
        "recoverable_heat_kwh": 0.0,
        "internal_reuse_kwh": 0.0,
        "transferred_heat_kwh": 0.0,
        "storage_soc_pct": 29.76048,
        "electricity_generated_kwh": 0.0,
        "rejected_heat_kwh": 0.0
      },
      {
        "hour_index": 2,
        "recoverable_heat_kwh": 0.0,
        "internal_reuse_kwh": 0.0,
        "transferred_heat_kwh": 0.0,
        "storage_soc_pct": 29.64143808,
        "electricity_generated_kwh": 0.0,
        "rejected_heat_kwh": 0.0
      },
      {
        "hour_index": 3,
        "recoverable_heat_kwh": 0.0,
        "internal_reuse_kwh": 0.0,
        "transferred_heat_kwh": 0.0,
        "storage_soc_pct": 29.52287232768,
        "electricity_generated_kwh": 0.0,
        "rejected_heat_kwh": 0.0
      },
      {
        "hour_index": 4,
        "recoverable_heat_kwh": 0.0,
        "internal_reuse_kwh": 0.0,
        "transferred_heat_kwh": 0.0,
        "storage_soc_pct": 29.404780838369284,
        "electricity_generated_kwh": 0.0,
        "rejected_heat_kwh": 0.0
      },
      {
        "hour_index": 5,
        "recoverable_heat_kwh": 0.0,
        "internal_reuse_kwh": 0.0,
        "transferred_heat_kwh": 0.0,
        "storage_soc_pct": 21.452458237678353,
        "electricity_generated_kwh": 0.0,
        "rejected_heat_kwh": 0.0
      },
      {
        "hour_index": 6,
        "recoverable_heat_kwh": 0.0,
        "internal_reuse_kwh": 0.0,
        "transferred_heat_kwh": 0.0,
        "storage_soc_pct": 10.0,
        "electricity_generated_kwh": 0.0,
        "rejected_heat_kwh": 0.0
      },
      {
        "hour_index": 7,
        "recoverable_heat_kwh": 0.0,
        "internal_reuse_kwh": 0.0,
        "transferred_heat_kwh": 0.0,
        "storage_soc_pct": 10.0,
        "electricity_generated_kwh": 0.0,
        "rejected_heat_kwh": 0.0
      },
      {
        "hour_index": 8,
        "recoverable_heat_kwh": 0.0,
        "internal_reuse_kwh": 0.0,
        "transferred_heat_kwh": 0.0,
        "storage_soc_pct": 10.0,
        "electricity_generated_kwh": 0.0,
        "rejected_heat_kwh": 0.0
      },
      {
        "hour_index": 9,
        "recoverable_heat_kwh": 0.0,
        "internal_reuse_kwh": 0.0,
        "transferred_heat_kwh": 0.0,
        "storage_soc_pct": 10.0,
        "electricity_generated_kwh": 0.0,
        "rejected_heat_kwh": 0.0
      },
      {
        "hour_index": 10,
        "recoverable_heat_kwh": 0.0,
        "internal_reuse_kwh": 0.0,
        "transferred_heat_kwh": 0.0,
        "storage_soc_pct": 10.0,
        "electricity_generated_kwh": 0.0,
        "rejected_heat_kwh": 0.0
      },
      {
        "hour_index": 11,
        "recoverable_heat_kwh": 0.0,
        "internal_reuse_kwh": 0.0,
        "transferred_heat_kwh": 0.0,
        "storage_soc_pct": 10.0,
        "electricity_generated_kwh": 0.0,
        "rejected_heat_kwh": 0.0
      },
      {
        "hour_index": 12,
        "recoverable_heat_kwh": 0.0,
        "internal_reuse_kwh": 0.0,
        "transferred_heat_kwh": 0.0,
        "storage_soc_pct": 10.0,
        "electricity_generated_kwh": 0.0,
        "rejected_heat_kwh": 0.0
      },
      {
        "hour_index": 13,
        "recoverable_heat_kwh": 0.0,
        "internal_reuse_kwh": 0.0,
        "transferred_heat_kwh": 0.0,
        "storage_soc_pct": 10.0,
        "electricity_generated_kwh": 0.0,
        "rejected_heat_kwh": 0.0
      },
      {
        "hour_index": 14,
        "recoverable_heat_kwh": 0.0,
        "internal_reuse_kwh": 0.0,
        "transferred_heat_kwh": 0.0,
        "storage_soc_pct": 10.0,
        "electricity_generated_kwh": 0.0,
        "rejected_heat_kwh": 0.0
      },
      {
        "hour_index": 15,
        "recoverable_heat_kwh": 0.0,
        "internal_reuse_kwh": 0.0,
        "transferred_heat_kwh": 0.0,
        "storage_soc_pct": 10.0,
        "electricity_generated_kwh": 0.0,
        "rejected_heat_kwh": 0.0
      },
      {
        "hour_index": 16,
        "recoverable_heat_kwh": 0.0,
        "internal_reuse_kwh": 0.0,
        "transferred_heat_kwh": 0.0,
        "storage_soc_pct": 10.0,
        "electricity_generated_kwh": 0.0,
        "rejected_heat_kwh": 0.0
      },
      {
        "hour_index": 17,
        "recoverable_heat_kwh": 0.0,
        "internal_reuse_kwh": 0.0,
        "transferred_heat_kwh": 0.0,
        "storage_soc_pct": 10.0,
        "electricity_generated_kwh": 0.0,
        "rejected_heat_kwh": 0.0
      },
      {
        "hour_index": 18,
        "recoverable_heat_kwh": 0.0,
        "internal_reuse_kwh": 0.0,
        "transferred_heat_kwh": 0.0,
        "storage_soc_pct": 10.0,
        "electricity_generated_kwh": 0.0,
        "rejected_heat_kwh": 0.0
      },
      {
        "hour_index": 19,
        "recoverable_heat_kwh": 0.0,
        "internal_reuse_kwh": 0.0,
        "transferred_heat_kwh": 0.0,
        "storage_soc_pct": 10.0,
        "electricity_generated_kwh": 0.0,
        "rejected_heat_kwh": 0.0
      },
      {
        "hour_index": 20,
        "recoverable_heat_kwh": 0.0,
        "internal_reuse_kwh": 0.0,
        "transferred_heat_kwh": 0.0,
        "storage_soc_pct": 10.0,
        "electricity_generated_kwh": 0.0,
        "rejected_heat_kwh": 0.0
      },
      {
        "hour_index": 21,
        "recoverable_heat_kwh": 0.0,
        "internal_reuse_kwh": 0.0,
        "transferred_heat_kwh": 0.0,
        "storage_soc_pct": 10.0,
        "electricity_generated_kwh": 0.0,
        "rejected_heat_kwh": 0.0
      },
      {
        "hour_index": 22,
        "recoverable_heat_kwh": 0.0,
        "internal_reuse_kwh": 0.0,
        "transferred_heat_kwh": 0.0,
        "storage_soc_pct": 10.0,
        "electricity_generated_kwh": 0.0,
        "rejected_heat_kwh": 0.0
      },
      {
        "hour_index": 23,
        "recoverable_heat_kwh": 0.0,
        "internal_reuse_kwh": 0.0,
        "transferred_heat_kwh": 0.0,
        "storage_soc_pct": 10.0,
        "electricity_generated_kwh": 0.0,
        "rejected_heat_kwh": 0.0
      }
    ],
    "visualization": {
      "simulation_id": "d2ad72e3-b376-4099-b753-5fdb0a659a3f",
      "timestamp": "2026-12-11T15:43:11.386169Z",
      "storage_fill_pct": 10.0,
      "storage_energy_kwh": 2500.0,
      "storage_coordinates": {
        "x_m": 0.0,
        "y_m": 0.0,
        "z_m": 0.0,
        "latitude": 23.0222,
        "longitude": 72.5728
      },
      "orc_operating_status": "standby",
      "orc_electrical_output_kw": 0.0,
      "orc_coordinates": {
        "x_m": 25.0,
        "y_m": 0.0,
        "z_m": -15.0,
        "latitude": 23.0224,
        "longitude": 72.5731
      },
      "factories": [
        {
          "factory_id": "11111111-1111-4111-8111-111111111101",
          "name": "Atlas Cement Works (Simulated)",
          "factory_type": "cement",
          "coordinates": {
            "x_m": -120.0,
            "y_m": 0.0,
            "z_m": -60.0,
            "latitude": 23.0225,
            "longitude": 72.5714
          },
          "waste_heat_kw": 0.0,
          "demand_kw": 0.0,
          "status": "idle"
        },
        {
          "factory_id": "11111111-1111-4111-8111-111111111102",
          "name": "Vulcan Electric Steel Mill (Simulated)",
          "factory_type": "steel",
          "coordinates": {
            "x_m": 120.0,
            "y_m": 0.0,
            "z_m": -75.0,
            "latitude": 23.0241,
            "longitude": 72.5742
          },
          "waste_heat_kw": 0.0,
          "demand_kw": 623.3333333333334,
          "status": "active"
        },
        {
          "factory_id": "11111111-1111-4111-8111-111111111103",
          "name": "LoomCraft Textile Finishing (Simulated)",
          "factory_type": "textile",
          "coordinates": {
            "x_m": -90.0,
            "y_m": 0.0,
            "z_m": 95.0,
            "latitude": 23.0209,
            "longitude": 72.5718
          },
          "waste_heat_kw": 0.0,
          "demand_kw": 1253.3333333333333,
          "status": "active"
        },
        {
          "factory_id": "11111111-1111-4111-8111-111111111104",
          "name": "HarvestFresh Food Processing (Simulated)",
          "factory_type": "food_processing",
          "coordinates": {
            "x_m": 100.0,
            "y_m": 0.0,
            "z_m": 90.0,
            "latitude": 23.0211,
            "longitude": 72.5739
          },
          "waste_heat_kw": 0.0,
          "demand_kw": 1202.6666666666667,
          "status": "active"
        }
      ],
      "flows": [
        {
          "flow_id": "99ac61b5-907e-4c08-97b2-48afbeb0d98b",
          "source_factory_id": "11111111-1111-4111-8111-111111111104",
          "destination_factory_id": "11111111-1111-4111-8111-111111111104",
          "destination_entity_id": "44444444-4444-4444-8444-444444444401",
          "heat_flow_power_kw": 100.60897699321215,
          "flow_type": "from_storage",
          "flow_status": "active",
          "source_coordinates": {
            "x_m": 0.0,
            "y_m": 0.0,
            "z_m": 0.0,
            "latitude": 23.0222,
            "longitude": 72.5728
          },
          "destination_coordinates": {
            "x_m": 100.0,
            "y_m": 0.0,
            "z_m": 90.0,
            "latitude": 23.0211,
            "longitude": 72.5739
          },
          "temperature_c": 280.0
        },
        {
          "flow_id": "d2980b60-3704-4197-a228-1e9616ca4e6b",
          "source_factory_id": "11111111-1111-4111-8111-111111111102",
          "destination_factory_id": "11111111-1111-4111-8111-111111111102",
          "destination_entity_id": "44444444-4444-4444-8444-444444444401",
          "heat_flow_power_kw": 39.80321457780838,
          "flow_type": "from_storage",
          "flow_status": "active",
          "source_coordinates": {
            "x_m": 0.0,
            "y_m": 0.0,
            "z_m": 0.0,
            "latitude": 23.0222,
            "longitude": 72.5728
          },
          "destination_coordinates": {
            "x_m": 120.0,
            "y_m": 0.0,
            "z_m": -75.0,
            "latitude": 23.0241,
            "longitude": 72.5742
          },
          "temperature_c": 280.0
        },
        {
          "flow_id": "93df89d8-fb63-4929-93fb-1db677ab8b85",
          "source_factory_id": "11111111-1111-4111-8111-111111111103",
          "destination_factory_id": "11111111-1111-4111-8111-111111111103",
          "destination_entity_id": "44444444-4444-4444-8444-444444444401",
          "heat_flow_power_kw": 47.601045607533486,
          "flow_type": "from_storage",
          "flow_status": "active",
          "source_coordinates": {
            "x_m": 0.0,
            "y_m": 0.0,
            "z_m": 0.0,
            "latitude": 23.0222,
            "longitude": 72.5728
          },
          "destination_coordinates": {
            "x_m": -90.0,
            "y_m": 0.0,
            "z_m": 95.0,
            "latitude": 23.0209,
            "longitude": 72.5718
          },
          "temperature_c": 280.0
        }
      ]
    }
  }
};
