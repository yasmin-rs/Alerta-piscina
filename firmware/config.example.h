#pragma once
// Copie este arquivo para config.h (na mesma pasta do sketch) antes de compilar.
// NUNCA publique o config.h com dados reais.
#define WIFI_SSID "NOME_DA_REDE"            // somente 2,4 GHz
#define WIFI_PASSWORD "SENHA_DA_REDE"
// IP do PC onde roda o broker (nunca "localhost" no ESP32).
#define MQTT_HOST "IP_DO_PC"
#define MQTT_PORT 1887
#define MQTT_USER "USUARIO_MQTT"
#define MQTT_PASSWORD "SENHA_MQTT"
#define MQTT_PREFIX "sm/g01/boia01"
#define MQTT_CLIENT_ID "sm-g01-boia01"
// Buzzer da boia: 0 ausente, 1 sempre, 2 reserva da central de parede.
#define BUZZER_MODE 2
#define CENTRAL_TIMEOUT_MS 10000
