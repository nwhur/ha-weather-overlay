<p align="center">
  <img src="custom_components/weather_overlay/brand/icon@2x.png" width="128" alt="Weather Overlay" />
</p>

# Weather Overlay (`v2.0.0-beta.1`) — Home Assistant 날씨·계절 오버레이

외부 의존성 없는 초경량 HTML5 Canvas 기반 **Home Assistant 전체 화면 날씨·계절 오버레이**입니다.  
**Zero-Config 자동 감지 설치**, **4단계 메뉴형 설정 UI**, **전용 대시보드 카드(`custom:weather-overlay-card`)**, **실시간 밀도·속도·투명도 슬라이더**, **캘린더·기념일·강풍 중복 연동**을 모두 내장했습니다.

[English README](README.md) · [자동화 가이드 (GitHub Pages)](https://github.com/nwhur/ha-weather-overlay/blob/main/docs/index.md)

[![Open your Home Assistant instance and open a repository inside the Home Assistant Community Store.](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=nwhur&repository=ha-weather-overlay&category=integration)

> **참고:** HA **설정 → 시스템 → 실험실(Labs)**의 **Winter mode**가 켜져 있으면 눈 효과가 중복됩니다. 전용 카드 상단에서 자동으로 감지해 경고 배너를 띄워줍니다.

## 자동 생성되는 엔티티 (5종)

| 엔티티 | 설명 |
|---|---|
| `select.weather_overlay_mode` | `auto`(자동), `off`(끄기), 또는 21종 수동 효과 선택 |
| `sensor.weather_overlay_active_effect` | 실제 화면에 표시되는 최종 효과 및 필터 속성 |
| `number.weather_overlay_density` | 입자 밀도 (`0.3` ~ `2.0`, 기본 `1.0`) |
| `number.weather_overlay_speed` | 애니메이션 속도 (`0.4` ~ `2.0`, 기본 `1.0`) |
| `number.weather_overlay_opacity` | 전체 투명도 (`0.2` ~ `1.0`, 기본 `1.0`) |

## 서비스

- `weather_overlay.preview` (`effect`, `duration_minutes: 5`) — 지정한 효과를 N분간 미리보기 후 자동 복귀
- `weather_overlay.cancel_preview` — 미리보기 즉시 종료

## 전용 대시보드 카드 (`custom:weather-overlay-card`)

시각적 카드 편집기에서 **`compact`**(1줄 상태 + 자동/끄기 + 펼치기) / **`full`**(22종 아이콘 그리드 + 5분 미리보기 + 실시간 슬라이더) 레이아웃을 선택할 수 있습니다.

```yaml
type: custom:weather-overlay-card
layout: compact
title: Weather Overlay
preview_minutes: 5
show_sliders: true
```

## 메뉴형 설정 UI (4개 카테고리)

**설정 → 기기 및 서비스 → Weather Overlay → 구성**:
1. **날씨 & 강풍 연동**: 기본/폴백 날씨 엔티티, 강풍 센서 및 임계 풍속(기본 `40 km/h`), 맑음/맑은 밤 개별 ON/OFF
2. **기념일 & 캘린더**: 눈 날짜(기본 `12-25, 01-01`), 벚꽃 날짜(예: `04-01~04-15`), 선택적 `calendar.*` 연동(일정 제목 키워드 `눈/snow/크리스마스`, `벚꽃/cherry`, `비/rain` 및 `[overlay:효과명]` 태그 지원)
3. **표시 범위 & 야간 자동 OFF**: 허용 사용자, 허용/제외 대시보드 경로, 모바일 비활성화, 시스템 모션 줄이기, 야간 자동 OFF(`auto` 모드 전용)
4. **비주얼 기본값**: 밀도·속도·투명도 기본값 설정

## 설치 방법 (HACS 베타)

1. **HACS → 통합구성요소 → ⋮ → 맞춤 저장소**
2. `https://github.com/nwhur/ha-weather-overlay` (유형: **통합구성요소**) 추가
3. *Show beta versions* 활성화 후 **`v2.0.0-beta.1`** 다운로드 → HA 재시작
4. **설정 → 기기 및 서비스 → 통합구성요소 추가 → Weather Overlay** 클릭 (날씨 엔티티 자동 감지 후 즉시 시작)

## 라이선스

[MIT](LICENSE)
