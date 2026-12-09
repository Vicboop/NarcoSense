# NarcoSense com Garmin Forerunner 965 e cintas BLE

## O que a app suporta

A app Android procura um sensor Bluetooth LE e lê o perfil standard **Heart Rate** do Bluetooth SIG (`0x180D` / característica `0x2A37`). Este é o formato esperado para o **Forerunner 965 em Broadcast Heart Rate** e para cintas que transmitam FC por BLE. A ligação é feita no seletor dentro da NarcoSense.

**ANT+ sozinho não funciona** nesta ligação Android: o telemóvel e a NarcoSense usam Bluetooth LE. Se uma cinta transmitir ANT+ e BLE e também estiver ligada ao Garmin, a Garmin recomenda usar ANT+ no relógio para deixar o canal BLE disponível para outra app/dispositivo.

## Forerunner 965

1. No relógio, mantém **LIGHT** premido para abrir Controlos e escolhe **Broadcast Heart Rate / Transmitir FC**; prime **START** para iniciar a transmissão. Em alternativa, mantém **MENU** premido e abre **Health & Wellness → Wrist Heart Rate → Broadcast Heart Rate**.
2. Para iniciar automaticamente com um treino, ativa **Broadcast Heart Rate** nas definições da atividade no FR965 e começa essa atividade.
3. No Redmi, abre **NarcoSense → Monitor → Ligar Sensor Cardíaco (BLE)**, concede a permissão de dispositivos próximos/Bluetooth se pedida e escolhe o Forerunner 965.
4. Mantém a transmissão ativa enquanto usas a app. A Garmin indica que transmitir FC reduz a autonomia da bateria.

## Cintas e sensores de peito

1. Coloca a cinta no peito e humedece os elétrodos se o fabricante o recomendar; muitos sensores só transmitem quando detetam contacto com a pele.
2. Ativa a cinta e mantém-na perto do telemóvel.
3. Na NarcoSense, abre **Monitor → Ligar Sensor Cardíaco (BLE)** e seleciona o sensor.
4. Se a cinta já estiver ligada ao FR965, usa ANT+ no Garmin quando a cinta também o suportar. Se continuar sem aparecer no telemóvel, desliga a ligação Bluetooth BLE que estiver a ocupar o sensor e tenta novamente.

## Limitações

- A NarcoSense liga a um sensor de cada vez e só lê sensores com o perfil BLE `0x180D`/`0x2A37`. Sensores exclusivamente ANT+, Wi-Fi ou com protocolo proprietário não são compatíveis com este leitor.
- A compatibilidade e a disponibilidade dos intervalos RR dependem do modelo e do firmware. O número de BPM pode funcionar mesmo quando o sensor não envia RR; nesse caso não se deve tratar a VFC/RMSSD apresentada como uma medição real.
- O Broadcast Heart Rate do FR965 pode ser ativado manualmente ou automaticamente ao iniciar uma atividade; a transmissão consome mais bateria.

## Referências

- [Manual oficial do Forerunner 965 — Broadcast Heart Rate](https://www8.garmin.com/manuals/apac/webhelp/forerunner965/EN-SG/GUID-6A7D55B6-EBC0-4235-8970-FE3795630EEF-8656.html)
- [Manual oficial — emparelhar sensores ANT+ ou Bluetooth](https://www8.garmin.com/manuals/apac/webhelp/forerunner965/EN-SG/GUID-7E7205A4-C2FA-47E9-B099-D24B64D9F060-6784.html)
- [Garmin Support — transmissão de FC por Bluetooth](https://support.garmin.com/en-US/?faq=Zj1947s6pqAHzBCAhLhrC9)
