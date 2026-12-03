# Alerta-piscina (Boia Conectada): painel web no celular e aviso por ntfy

Projeto final de Sistemas Microprocessados (2026.3, UFABC, Engenharia de Instrumentação, Automação e Robótica).
Um ESP32 com acelerômetro/giroscópio MPU-6050 detecta perturbações mecânicas e decide **localmente** (máquina de estados com alarme travado). O estado é publicado por MQTT; um servidor Node.js mostra um **painel web que abre no celular** e envia avisos pelo [ntfy](https://ntfy.sh).

> Protótipo acadêmico. **Não detecta afogamento** e não é equipamento de segurança. Ensaios feitos com objetos inertes, em bancada seca.

## Conteúdo

| Pasta | O que tem |
|---|---|
| `servidor/` | `server.js` (painel + comandos + aviso ntfy), `package.json`, `mosquitto_lab.conf` (broker de bancada) |
| `firmware/` | `config.example.h` com marcadores no lugar dos dados de rede |
| `docs/figuras/` | Capturas do painel aberto no celular (DESARMADO, VIGIANDO, SUSPEITA, ALARME) |

## Créditos e o que NÃO está neste repositório

O firmware da boia (`Boia_Conectada.ino`, versão 2.2) e o manual didático são material do **prof. Luiz Alberto Luz de Almeida** (Sistemas Microprocessados, UFABC) e **não** são redistribuídos aqui nem estão sob a licença MIT deste repositório. Obtenha-os com o material da disciplina. A licença MIT cobre apenas os arquivos escritos pela equipe.

## Como rodar o painel

Requisitos: Node.js 18 ou superior e um broker Mosquitto em que a boia publique em `sm/g01/boia01/...`.

```powershell
# 1) Broker de bancada (porta 1887, sem administrador)
mosquitto.exe -c "$HOME\mosquitto_lab.conf" -v

# 2) Painel
cd servidor
npm install
$env:NTFY_TOPIC = "um-nome-secreto-e-dificil-de-adivinhar"
$env:HOST  = "0.0.0.0"      # permite abrir de outros aparelhos da rede
$env:SENHA = "uma-senha"    # exige senha nos botões ARM/ACK/DISARM/teste
node server.js
```

No celular (na **mesma rede** do PC), abra `http://IP_DO_PC:3000` e instale o app ntfy assinando o mesmo nome de tópico. O IP do PC aparece em `ipconfig`.

Variáveis: `BROKER` (padrão `mqtt://127.0.0.1:1887`), `PREFIX`, `NTFY_TOPIC`, `PORTA` (3000), `HOST` (padrão `127.0.0.1`, só o próprio PC) e `SENHA`.

## Segurança

- O broker de bancada é **anônimo e sem TLS**: só para rede de teste. Nunca exponha a porta na Internet.
- Com `HOST=0.0.0.0` e sem `SENHA`, qualquer aparelho da rede pode armar e desarmar. Use `SENHA`.
- O nome do tópico ntfy funciona como senha: quem o conhece lê e envia avisos. Não o publique.
- Nunca versione `config.h` (veja `.gitignore`).

## Limitações

Detecção, falsos alarmes e latência **não foram medidos** com repetições; "enviado" no painel significa que o ntfy aceitou a mensagem, não que o celular a exibiu; o servidor não guarda histórico.

## Licença

MIT (veja `LICENSE`) para os arquivos da equipe; as figuras em `docs/figuras/` sob CC BY 4.0.
