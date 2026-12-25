# Weather Overlay (Home Assistant 날씨·계절 화면 효과)

외부 의존성 없는 초경량 HTML5 Canvas 기반 **Home Assistant 전체 화면 날씨·계절 오버레이**입니다.  
다크/라이트 모드 자동 대응, 사용자·대시보드별 표시 필터링, 강풍 중복 휘날림 효과, 봄철 벚꽃잎 효과를 지원합니다.

[English README](README.md) · [자동화 가이드 (GitHub Pages)](https://nwhur.github.io/ha-weather-overlay/)

[![Open your Home Assistant instance and open a repository inside the Home Assistant Community Store.](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=nwhur&repository=ha-weather-overlay&category=integration)
[![Open your Home Assistant instance and show the blueprint import dialog with a specific blueprint pre-filled.](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fnwhur%2Fha-weather-overlay%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Fweather_overlay_auto.yaml)

## 주요 기능

- **선택 엔티티 1개(`select.weather_overlay_effect`)** — 자동화, 스크립트, 대시보드 카드에서 **22종 효과**를 즉시 선택·전환
- **JS 리소스 자동 등록** — 별도로 `configuration.yaml`이나 Lovelace 리소스를 수정할 필요 없음
- **강풍 중복 휘날림** — 눈·비·진눈깨비·폭우·뇌우·번개·안개·우박·벚꽃이 강풍 기준과 겹치면 바람결 리본과 함께 대각선으로 휘날림 (`<효과>_windy`)
- **봄철 벚꽃잎 효과** — `cherry_blossom` / `cherry_blossom_windy` (노치가 들어간 3D 회전 벚꽃잎)
- **세밀한 표시 옵션 (UI)** — 특정 사용자만 표시, 허용/제외 대시보드 경로 지정, 효과 강도(`low`/`normal`/`high`), 모바일 비활성화, 시스템 모션 줄이기 존중
- **배터리·CPU 절약** — `off` 상태이거나 백그라운드 탭일 때 애니메이션 루프(`requestAnimationFrame`) 완전 정지

## 설치 방법

### 1. HACS로 통합구성요소 설치
1. **HACS → 통합구성요소 → ⋮ → 맞춤 저장소** 클릭
2. 저장소 URL `https://github.com/nwhur/ha-weather-overlay`, 유형 **통합구성요소(Integration)** 추가
3. **Weather Overlay** 다운로드 후 Home Assistant 재시작
4. **설정 → 기기 및 서비스 → 통합구성요소 추가 → Weather Overlay** 등록
5. 원하는 표시 옵션(사용자·대시보드·강도 등)을 선택하고 저장

### 2. 자동화 블루프린트 가져오기 (선택)
위 **Blueprint Import** 배지를 누르거나 아래 URL을 가져오세요:
```text
https://github.com/nwhur/ha-weather-overlay/blob/main/blueprints/automation/weather_overlay_auto.yaml
```
- `effect_entity`: `select.weather_overlay_effect`
- `weather_entity`: 기본 날씨 엔티티 (`weather.*`)
- `wind_sensor` / `wind_threshold`: 강풍 센서 및 임계 풍속 (기본 `40` km/h)
- `snow_dates`: 날씨 무관 눈 내릴 날짜 (기본 `12-25, 01-01`, 범위 `MM-DD~MM-DD` 지원)
- `cherry_blossom_dates`: 벚꽃잎 날짜 (예: `04-01~04-15`)

## 지원 효과 (22종)

| 효과 | 설명 | 강풍 중복 |
|---|---|---|
| `off` | 꺼짐 (루프 완전 정지) | — |
| `snow` | 깊이감 있는 눈송이 | `snow_windy` |
| `sleet` | 눈 + 비 혼합 진눈깨비 | `sleet_windy` |
| `rain` | 사선 빗줄기 + 바닥 물보라 | `rain_windy` |
| `pouring` | 굵고 빠른 폭우 + 빗안개 | `pouring_windy` |
| `thunderstorm` | 폭우 + 갈라지는 번개 + 은은한 섬광 | `thunderstorm_windy` |
| `lightning` | 마른 번개 + 하늘 발광 | `lightning_windy` |
| `fog` | 4겹 반투명 이동 안개 | `fog_windy` |
| `hail` | 고속 얼음 알갱이 + 바닥 바운스 | `hail_windy` |
| `windy` | 반투명 바람결 리본 + 비산 입자 | — |
| `cherry_blossom` | 흩날리는 벚꽃잎 | `cherry_blossom_windy` |
| `clear_night` | 반짝이는 별 + 별똥별 | — |
| `sunny` | 우측 상단 은은한 금빛 햇살 | — |

## 자동화 활용 가이드

벚꽃 시즌 자동화, 특정 기념일 눈 효과, 야간 자동 소등, 대시보드 미리보기 카드 예시는 [GitHub Pages 자동화 가이드](https://nwhur.github.io/ha-weather-overlay/)를 참고하세요.

## 라이선스

[MIT](LICENSE)
