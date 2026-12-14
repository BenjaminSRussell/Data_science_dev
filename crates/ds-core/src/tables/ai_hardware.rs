//! Table from `src/js/data/aiHardware.js` (data tier): `AI_HARDWARE`, the GPUs and
//! accelerators for the AI companion. The helpers `getAllAIHardware` and
//! `findAIHardwareById` stay in JS, since they are functions over this table.

use serde::Serialize;
use wasm_bindgen::prelude::*;

/// One GPU or accelerator. Fields are in the JS key order.
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AiHardwareItem {
    pub id: &'static str,
    pub name: &'static str,
    pub description: &'static str,
    pub price: f64,
    pub multiplier: f64,
    pub unlock_rank: f64,
}

/// `AI_HARDWARE`: the `GPU` list, then the `ACCELERATOR` list.
#[derive(Debug, Serialize)]
pub struct AiHardware {
    #[serde(rename = "GPU")]
    pub gpu: &'static [AiHardwareItem],
    #[serde(rename = "ACCELERATOR")]
    pub accelerator: &'static [AiHardwareItem],
}

const GPU: [AiHardwareItem; 6] = [
    AiHardwareItem {
        id: "gpu_basic",
        name: "Basic GPU",
        description: "Entry-level GPU for AI acceleration.",
        price: 500.0,
        multiplier: 1.0,
        unlock_rank: 1.0,
    },
    AiHardwareItem {
        id: "gpu_mid",
        name: "Mid-Range GPU",
        description: "Solid GPU for AI training.",
        price: 1200.0,
        multiplier: 2.5,
        unlock_rank: 2.0,
    },
    AiHardwareItem {
        id: "gpu_v100",
        name: "NVIDIA V100",
        description: "Professional GPU for deep learning.",
        price: 2800.0,
        multiplier: 4.0,
        unlock_rank: 3.0,
    },
    AiHardwareItem {
        id: "gpu_rtx4090",
        name: "RTX 4090",
        description: "Consumer flagship for AI workloads.",
        price: 3200.0,
        multiplier: 5.0,
        unlock_rank: 4.0,
    },
    AiHardwareItem {
        id: "gpu_a100",
        name: "NVIDIA A100",
        description: "Data center GPU for large models.",
        price: 8000.0,
        multiplier: 8.0,
        unlock_rank: 5.0,
    },
    AiHardwareItem {
        id: "gpu_h100",
        name: "NVIDIA H100",
        description: "Latest tensor GPU for transformer models.",
        price: 15000.0,
        multiplier: 12.0,
        unlock_rank: 7.0,
    },
];

const ACCELERATOR: [AiHardwareItem; 2] = [
    AiHardwareItem {
        id: "tpu_v4",
        name: "TPU v4",
        description: "Tensor Processing Unit for ML.",
        price: 3500.0,
        multiplier: 6.0,
        unlock_rank: 4.0,
    },
    AiHardwareItem {
        id: "gaudi_accelerator",
        name: "Gaudi Accelerator",
        description: "Deep learning accelerator.",
        price: 2500.0,
        multiplier: 3.5,
        unlock_rank: 3.0,
    },
];

/// `AI_HARDWARE`, in the original order.
pub static AI_HARDWARE: AiHardware = AiHardware {
    gpu: &GPU,
    accelerator: &ACCELERATOR,
};

#[wasm_bindgen(js_name = tableAiHardware)]
pub fn table_ai_hardware() -> Result<JsValue, JsValue> {
    super::to_js(&AI_HARDWARE)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::collections::HashSet;

    #[test]
    fn counts_and_unique_ids() {
        assert_eq!(AI_HARDWARE.gpu.len(), 6);
        assert_eq!(AI_HARDWARE.accelerator.len(), 2);
        let ids: HashSet<_> = AI_HARDWARE
            .gpu
            .iter()
            .chain(AI_HARDWARE.accelerator)
            .map(|i| i.id)
            .collect();
        assert_eq!(ids.len(), 8);
    }

    #[test]
    fn known_row() {
        let tpu = &AI_HARDWARE.accelerator[0];
        assert_eq!(tpu.id, "tpu_v4");
        assert_eq!(tpu.price, 3500.0);
        assert_eq!(tpu.multiplier, 6.0);
        assert_eq!(tpu.unlock_rank, 4.0);
    }
}
