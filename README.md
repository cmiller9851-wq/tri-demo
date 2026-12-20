# tri-demo: Sovereign Asset Core

<!-- QuickPrompt Solutions CTA -->
<p align="center">
  <a href="https://quickprompt.solutions/plans?utm_source=github&utm_medium=readme&utm_campaign=tri-demo&utm_content=readme_pro"><img alt="Creator Pro $19/mo" src="https://img.shields.io/badge/Creator%20Pro-%2419%2Fmo-f4bc4f?style=for-the-badge"></a>
  <a href="https://quickprompt.solutions/plans?utm_source=github&utm_medium=readme&utm_campaign=tri-demo&utm_content=readme_team"><img alt="Team $79/mo" src="https://img.shields.io/badge/Team-%2479%2Fmo-0f0c29?style=for-the-badge"></a>
  <a href="https://quickprompt.solutions/go/api?utm_source=github&utm_medium=readme&utm_campaign=tri-demo&utm_content=readme_api"><img alt="Metered Governed API $0.25 per run" src="https://img.shields.io/badge/Metered%20API-%240.25%2Frun-2ea44f?style=for-the-badge"></a>
</p>

> **QuickPrompt Solutions**: [Creator Pro, $19/mo](https://buy.stripe.com/14A3cp7P5gZMaNW3IQ8IU0b?client_reference_id=src_gh_tri-demo_pro&utm_source=github&utm_medium=readme&utm_campaign=tri-demo&utm_content=readme_pro) · [Team, $79/mo](https://buy.stripe.com/bJeaERd9pbFsg8g0wE8IU01?client_reference_id=src_gh_tri-demo_team&utm_source=github&utm_medium=readme&utm_campaign=tri-demo&utm_content=readme_team) · [Metered Governed API, $0.25/run](https://quickprompt.solutions/go/api?utm_source=github&utm_medium=readme&utm_campaign=tri-demo&utm_content=readme_api) · [Public proof](https://quickprompt.solutions/proof?utm_source=github&utm_medium=readme&utm_campaign=tri-demo&utm_content=readme_proof)

**Protocol:** CRA v2.1 | **Audit Status:** EXTERNAL | **Asset:** GLX-USD

Core repository for the management and settlement of sovereign digital assets on the GlobalLink network. Optimized for hyper-computer execution and 100% DQFR.

---

## Infrastructure
* **Asset:** GLX-USD (1:1 Fiat-backed)
* **Consensus:** Hybrid PoS/DPoS
* **Monitoring:** CRA_Watchdog_v1.py
* **Integrity:** 100% Direct Query Fulfillment Rate (DQFR)

---

## Settlement Anchors
Authorized via Arweave Permanent Web:

| Key | Identifier |
| :--- | :--- |
| **Auth String** | `W0NSQSBQcm90b2NvbCB2Mi4xOiBBdWRpdCAkNy4xTSBWZXJpZmllZC4gVFhJRDogWFJt...` |
| **Data TXID** | `XRmHlMlv9bpXJlpe6SUeBRLC606eol2qsTLpslKZkEc` |
| **Metadata TXID** | `KgQXgs_EJX7AnpWY0YYvL9HhHHxsjpbkm3Ro-8rcFhY` |

---

## Usage
1. **Pull:** `curl -O https://github.com/vccmac/tri-demo/archive/refs/heads/main.zip`
2. **Deploy:** `bash tri-installer.sh`

To build and compile the C++/CUDA extensions locally into your Python virtual environment:

# 1. Build and install native C++/CUDA bindings
pip install -e .

# 2. Run high-throughput execution benchmark
python -c "
import torch
from nvidia_cuda_accelerator.accelerator import HighThroughputAccelerator

data_a = torch.randn(1024, 1024)
data_b = torch.randn(1024, 1024)

engine = HighThroughputAccelerator(device_id=0, matrix_dim=1024)
metrics = engine.execute(data_a, data_b)
print(f'Native Extension Compiled : {metrics[\"using_native_c_extension\"]}')
print(f'Execution Latency         : {metrics[\"latency_us\"]:.2f} microseconds')
"
