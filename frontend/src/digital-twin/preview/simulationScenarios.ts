// Generated from thermalbank_engine.run_simulation()
import type { SimulationResult } from "../../../../shared/types/frontend-types";
export const SIMULATION_SCENARIOS: Record<"baseline" | "discharge", SimulationResult> = {
  "baseline": {
    "simulation_id": "b3b859f5-8db8-40d7-94f2-9b8bd6c89031",
    "scenario_name": "Baseline 24h Simulated Industrial Park",
    "status": "completed",
    "created_at": "2026-12-11T14:57:56.485827Z",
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
        "id": "345c5138-1456-4d69-bece-9d79c606bb20",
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
        "id": "6fd6f1d4-ab59-4ff4-8ad5-85f52e853aee",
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
        "id": "217bee21-9ba4-455a-8c8a-ebb3504bcc7f",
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
        "id": "e0556dea-83fb-44d5-b64d-e432ddd60600",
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
        "id": "ff5d5a4b-db90-4ec2-aaf9-59d426ce7dd7",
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
        "id": "738dc6c4-fd74-48b9-ac48-61aac7319d14",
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
        "id": "8afb421c-9257-48c2-b43b-72982ca58cf2",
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
        "id": "e0bd4872-9dc8-40f1-b7a4-4e736176a01c",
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
        "id": "eaf42b25-2e30-4cad-82fa-3eefecaebc1f",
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
        "id": "2ae0450c-aa04-4545-9bd3-c39592f8e6d1",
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
        "id": "0efc3490-0315-4b6d-b341-0d4df0c997b5",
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
        "id": "16040610-d8bc-4574-b1a0-1aceebf58f7f",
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
        "id": "08a3b9cc-14e7-4639-b127-01db5019702a",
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
        "id": "3c91f463-8351-4212-b369-025372d79d88",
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
        "id": "89b4a058-63ac-4598-b25d-211e438aaa1c",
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
        "id": "878ec92b-b6b1-416e-bc9c-5b6879cdb376",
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
        "id": "74b7cb44-63ed-4852-addc-0c64e7f1391e",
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
        "id": "315cb93e-1b9a-4bed-ab27-e209b6483a24",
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
        "id": "029f499a-af95-446e-9fb4-702d33c48eab",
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
        "id": "b35de635-1610-47c3-914e-63960888ed7d",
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
        "id": "ddd6f5c2-5c1d-4660-a480-bf7e96845063",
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
        "id": "33d7d8cc-a400-465a-80c8-45cc8b3fba22",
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
        "id": "42bcc228-17f5-471c-b154-05edba60e2ba",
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
        "id": "621e7383-b38e-41d7-aacb-65e19327ac85",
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
        "id": "2f492ac9-dbcd-41f4-8a80-f452e7c80d31",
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
        "id": "8181442f-86f4-456e-84be-5a34f72c3be4",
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
        "id": "bf266574-51ac-471d-9acb-3675bb1f7f5c",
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
      "simulation_id": "b3b859f5-8db8-40d7-94f2-9b8bd6c89031",
      "timestamp": "2026-12-11T14:57:56.485827Z",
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
      "orc_electrical_output_kw": 732.5516817254141,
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
          "flow_id": "648c2e0f-8da8-4b10-a7bd-1e9684df7b1c",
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
          "flow_id": "cfc8e14b-98ae-4fdc-8ef0-c71067fae170",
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
          "flow_id": "a7de8e7d-90b9-4aa8-9643-738235baf598",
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
          "flow_id": "f5e5628c-e3ec-4529-aed0-3e57bb532d4b",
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
          "flow_id": "a6ba1078-b7c3-4c96-96d2-cbd4a2b546d3",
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
          "flow_id": "f44eae6f-769d-404d-8f57-df5de6fd7e3c",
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
          "flow_id": "934aae15-7db8-4f60-9582-8fa3eac2f3c5",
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
          "flow_id": "1f758493-2399-4b0c-a6c6-08ff52815354",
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
          "flow_id": "3c2935a0-7845-4aac-a9c0-2af98d284ef2",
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
          "flow_id": "af777e16-ea2c-416d-8745-c954b533f485",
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
          "flow_id": "0dc149f2-1a13-4737-8b42-086490a3782d",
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
          "flow_id": "73e041f1-d862-4d67-9e3e-bad4ab68b0ac",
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
          "flow_id": "5a78adc1-69a3-4fa1-969d-7f138747df9f",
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
    "simulation_id": "88bfc436-9468-425f-875a-604258f37118",
    "scenario_name": "Night Storage Discharge (Simulated)",
    "status": "completed",
    "created_at": "2026-12-11T14:57:56.488168Z",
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
      "energy_savings_usd": 225.61588461426481,
      "co2_avoided_kg": 992.7098923027652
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
      "simulation_id": "88bfc436-9468-425f-875a-604258f37118",
      "timestamp": "2026-12-11T14:57:56.488168Z",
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
          "flow_id": "3bcd1f81-7ee3-4946-ba30-659bd6008e4a",
          "source_factory_id": "11111111-1111-4111-8111-111111111104",
          "destination_factory_id": "11111111-1111-4111-8111-111111111104",
          "destination_entity_id": "44444444-4444-4444-8444-444444444401",
          "heat_flow_power_kw": 100.84009896295817,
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
          "flow_id": "3951c1ed-adbf-424d-90c7-02bc94d49f9d",
          "source_factory_id": "11111111-1111-4111-8111-111111111102",
          "destination_factory_id": "11111111-1111-4111-8111-111111111102",
          "destination_entity_id": "44444444-4444-4444-8444-444444444401",
          "heat_flow_power_kw": 38.958333333333336,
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
          "flow_id": "e22e46bc-64fd-40b8-9fe6-b7e9d38829e8",
          "source_factory_id": "11111111-1111-4111-8111-111111111103",
          "destination_factory_id": "11111111-1111-4111-8111-111111111103",
          "destination_entity_id": "44444444-4444-4444-8444-444444444401",
          "heat_flow_power_kw": 46.666666666666664,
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
