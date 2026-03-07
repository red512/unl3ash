# unl3ash


<img width="762" height="502" alt="image" src="https://github.com/user-attachments/assets/2e692217-1506-4e24-b609-5752ee90c273" />


[![CI](https://img.shields.io/badge/CI-GitHub_Actions-blue.svg)](https://github.com/red512/unl3ash/actions)
[![Node](https://img.shields.io/badge/Node.js-20-green.svg)](https://nodejs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.5-blue.svg)](https://www.typescriptlang.org/)
[![Docker](https://img.shields.io/badge/Docker-Multi--arch-blue.svg)](https://hub.docker.com/)

## Related Repositories

- **[unl3ash](https://github.com/red512/unl3ash)** — Application source code, CI/CD pipelines, Dockerfile
- **[unl3ash-gitops](https://github.com/red512/unl3ash-gitops)** — Helm chart, ArgoCD application manifests
- **[unl3ash-terraform](https://github.com/red512/unl3ash-terraform)** — Infrastructure as Code (EKS, VPC, IAM, S3, ECR)

<!-- ![Architecture Diagram](docs/architecture.png) -->

> S3 file existence checker — a lightweight Node.js Express service deployed to EKS via GitOps, with full infrastructure automation.

## Features

- **S3 File Check** — `HEAD` object lookup via AWS SDK v3, returning 200/404/400/500
- **Liveness Probe** — `/healthz` endpoint for Kubernetes health checks
- **IRSA Authentication** — No hardcoded credentials; IAM Roles for Service Accounts
- **Multi-arch Docker Image** — `linux/amd64` + `linux/arm64` via Buildx
- **GitOps Deployment** — ArgoCD auto-syncs from Helm chart on every push
- **Security Scanning** — Grype vulnerability scan in CI pipeline
- **HPA Autoscaling** — CPU-based horizontal pod autoscaler (1-3 replicas)


<img width="2118" height="683" alt="image" src="https://github.com/user-attachments/assets/b5d2023f-f71d-4962-8c8f-5b18f14f582e" />



## Architecture

```mermaid
graph TB
    Client[Client] -->|curl /check-file| ALB[AWS Load Balancer]
    ALB --> Service[K8s Service :80]
    Service --> Pod[unl3ash Pod :3000]
    Pod -->|IRSA Auth| S3[S3 Bucket]

    subgraph EKS Cluster
        Service
        Pod
        ArgoCD[ArgoCD]
        HPA[HPA 1-3 replicas]
        MetricsServer[Metrics Server]
    end

    ArgoCD -->|watches & syncs| GitOps[unl3ash-gitops<br/>Helm Chart]
    HPA -->|scales| Pod
    MetricsServer -->|metrics| HPA
```

```mermaid
graph LR
    Dev[Developer] -->|git push| GH[GitHub]
    GH --> CI[GitHub Actions CI]
    GH --> CD[GitHub Actions CD]

    CI --> Lint[Lint]
    CI --> Build[Build]
    CI --> Test[Test + Coverage]
    CI --> Scan[Grype Security Scan]
    CI --> Notify[Slack Notification]

    CD -->|OIDC Auth| IAM[IAM Role]
    IAM -->|Push Image| ECR[ECR Registry]
    ECR -.->|Image Pull| Pod[EKS Pod]
```

## Quick Start

```bash
git clone https://github.com/red512/unl3ash.git && cd unl3ash
npm ci

# Required env var (app throws on startup if missing)
export BUCKET_NAME="your-bucket-name"

# Build & run
npm run build && npm start
npm test
npm run lint

# Docker
docker build -t unl3ash:local .
docker run -p 3000:3000 -e BUCKET_NAME="your-bucket-name" unl3ash:local
```

## API

| Method | Path | Description | Response |
|--------|------|-------------|----------|
| `GET` | `/check-file?fileName=<name>` | Check if file exists in S3 | 200 / 404 / 400 / 500 |
| `GET` | `/healthz` | Liveness probe | `200 ok` |

```bash
curl "http://localhost:3000/check-file?fileName=k8s.png"
# -> 200: The file "k8s.png" exists in the bucket.
```

## CI/CD Pipelines

**CI** (`test-unl3ash.yaml`) — push/PR to `main`:
`Lint -> Build -> Test -> Grype Security Scan -> Slack Notification`

<img width="826" height="68" alt="image" src="https://github.com/user-attachments/assets/f4c81210-ac58-46f5-a0fd-4d9db158aa34" />


**CD** (`publish-unl3ash.yaml`) — push to `main` or `unl3ash-v*` tags:
`Tests -> Docker Build (multi-arch) -> Push to ECR (via OIDC) -> Update GitOps Image Tag -> Slack Notification`

After a successful push to ECR, the pipeline automatically updates the image tag in `unl3ash-gitops` `values.yaml` with the commit hash, triggering ArgoCD to deploy the new version.


<img width="895" height="119" alt="image" src="https://github.com/user-attachments/assets/b40e7ec0-6d09-4d54-8850-da96c5044dda" />



#######################################################


<img width="1089" height="624" alt="image" src="https://github.com/user-attachments/assets/1aee358e-1e24-4e16-af9e-ac30bf20461f" />


###############  GRYPE OUTPUT  #########################

<img width="1050" height="501" alt="image" src="https://github.com/user-attachments/assets/1bab59d3-84fb-4b5b-92af-92bc07075a59" />



| Secret | Used by |
|--------|---------|
| `AWS_ECR_ROLE_ARN` | CD — OIDC role for ECR push |
| `GITOPS_PAT` | CD — fine-grained PAT to push image tag to `unl3ash-gitops` |
| `SLACK_WEBHOOK_URL` | CI/CD — build notifications |

<!-- ![CI Results](docs/ci-results.png) -->

---

## Infrastructure — `unl3ash-terraform`

Terraform provisions all AWS resources using community modules.

**Checkov** (`checkov.yaml`) — IaC security scanning on push/PR to `main`:
`Terraform Scan -> Slack Notification`

Known acceptable findings (demo scope) are suppressed via `.checkov.yml` with documented reasoning.

<img width="733" height="91" alt="image" src="https://github.com/user-attachments/assets/9405914e-4482-4a51-8d9c-2fde315538ff" />


```bash
cd unl3ash-terraform && terraform init && terraform plan && terraform apply
```

| Variable | Default | Description |
|----------|---------|-------------|
| `cluster_name` | `unl3ash-eks` | EKS cluster name |
| `bucket_name` | `unl3ash-bucket` | S3 bucket name |
| `worker_group_instance_type` | `["t3.medium"]` | EC2 instance types |
| `github_repository` | `red512/unl3ash` | GitHub repo for OIDC trust |

```
unl3ash-terraform/
├── aws-provider.tf              # Provider config (us-east-1)
├── backend.tf                   # Remote state (S3 + DynamoDB) — template
├── variables.tf                 # Input variables with defaults
├── outputs.tf                   # ECR URL, IRSA ARN, bucket name
├── data.tf                      # AWS caller identity
├── vpc.tf                       # VPC, subnets, NAT gateway
├── eks.tf                       # EKS cluster + managed node groups
├── iam.tf                       # IRSA, OIDC, admin roles/policies
├── s3.tf                        # S3 bucket + encryption + versioning
├── ecr.tf                       # ECR repository + lifecycle policy
├── helm-provider.tf             # Helm provider for EKS
├── argocd.tf                    # ArgoCD Helm release
├── load-balancer-controller.tf  # AWS LB Controller Helm release
├── bootstrap/
│   └── main.tf                  # State bucket + DynamoDB (one-time)
└── helm-values/
    └── argocd-values.yaml       # ArgoCD Helm overrides
```

---

## GitOps — `unl3ash-gitops`

ArgoCD watches this repo and auto-syncs the Helm chart to EKS with **auto-sync**, **self-heal**, and **prune** enabled.

- **Deployment** — Non-root container, read-only filesystem, all capabilities dropped
- **Service** — LoadBalancer (AWS ALB), port 80 -> 3000
- **HPA** — CPU-based autoscaling, 1-3 replicas at 80% threshold
- **ServiceAccount** — Annotated with IRSA role ARN for S3 access

```
unl3ash-gitops/
├── argocd/
│   └── apps/
│       ├── unl3ash-app.yaml          # ArgoCD Application for unl3ash
│       └── metrics-server-app.yaml   # ArgoCD Application for metrics-server
└── helm/
    └── unl3ash-helm-chart/
        ├── Chart.yaml
        ├── values.yaml
        └── templates/
            ├── deployment.yaml
            ├── service.yaml
            ├── hpa.yaml
            └── serviceaccount.yaml
```

---

## Security

- **Container** — Non-root user, read-only filesystem, all capabilities dropped
- **AWS Auth (App)** — IRSA with least-privilege S3 policy (`s3:GetObject`, `s3:ListBucket`)
- **AWS Auth (CI)** — GitHub OIDC for keyless ECR push, scoped to `repo:red512/unl3ash:*`
- **Scanning** — Grype in CI (fail on medium+ severity), Checkov for Terraform IaC misconfigurations
- **Network** — Private subnets for nodes, public access via ALB only
- **S3** — Public access blocked, versioning enabled, AES256 encryption

## Testing

```
 PASS  ./index.test.ts
  unl3ash app
    health endpoints
      ✓ GET /healthz returns 200 ok
    GET /check-file
      ✓ returns 400 with message when fileName param is missing
      ✓ returns 200 with fileName in body when file exists in S3
      ✓ returns 404 with fileName in body when file does not exist in S3
      ✓ returns 500 on unexpected S3 error

Test Suites: 1 passed, 1 total
Tests:       5 passed, 5 total
```

<!-- ![Test Results](docs/test-results.png) -->

<!-- ![Slack Notification](docs/slack-notification.png) -->
