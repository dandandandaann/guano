import { useState } from 'react';
import {
  Container,
  Typography,
  TextField,
  Button,
  Box,
  Stack,
  Alert,
  MenuItem,
} from '@mui/material';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';

import { validateAbismoV2Inputs } from '@/utils';
import {
  calculatePitDepthV2,
  MIN_AIR_TEMPERATURE,
  MAX_AIR_TEMPERATURE,
  DRAG_DEPTH_THRESHOLD,
  type AbismoV2Result,
  type RockType,
  type RockShape,
} from './logic';

const ROCK_TYPE_OPTIONS: { value: RockType; label: string }[] = [
  { value: 'granite', label: 'Granito' },
  { value: 'limestone', label: 'Calcário' },
];

const ROCK_SHAPE_OPTIONS: { value: RockShape; label: string }[] = [
  { value: 'spherical', label: 'Esférico' },
  { value: 'rounded', label: 'Arredondado' },
  { value: 'irregular', label: 'Irregular' },
  { value: 'flat', label: 'Achatado' },
];

type FieldErrors = { time?: string; height?: string; temperature?: string };

/**
 * AbismoV2Calculator - pit depth estimation with temperature-corrected
 * speed of sound and air-drag correction for pits deeper than 100 m.
 *
 * Flow: User inputs → Validation → Calculation → Result display
 */
export function AbismoV2Calculator() {
  const [timeInput, setTimeInput] = useState<string>('');
  const [heightInput, setHeightInput] = useState<string>('1.5');
  const [temperatureInput, setTemperatureInput] = useState<string>('25');
  const [rockType, setRockType] = useState<RockType>('granite');
  const [rockShape, setRockShape] = useState<RockShape>('irregular');
  const [result, setResult] = useState<AbismoV2Result | null>(null);
  const [errors, setErrors] = useState<FieldErrors>({});

  const clearError = (field: keyof FieldErrors) => {
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    }
  };

  const handleCalculate = () => {
    const validationResult = validateAbismoV2Inputs(
      timeInput,
      heightInput,
      temperatureInput,
      MIN_AIR_TEMPERATURE,
      MAX_AIR_TEMPERATURE,
    );

    if (!validationResult.valid) {
      setErrors(validationResult.errors);
      setResult(null);
      return;
    }

    setResult(
      calculatePitDepthV2({
        timeSeconds: parseFloat(timeInput),
        releaseHeightMeters: parseFloat(heightInput),
        airTemperatureCelsius: parseFloat(temperatureInput),
        rockType,
        rockShape,
      }),
    );
    setErrors({});
  };

  return (
    <Container maxWidth="sm" sx={{ py: 4 }}>
      <Box sx={{ mb: 4 }}>
        <Typography variant="h4" component="h1" gutterBottom>
          Calculadora de Abismo v2
        </Typography>
        <Typography variant="body1" color="text.secondary">
          Estima a profundidade de um abismo a partir do tempo entre soltar a
          pedra e ouvir o impacto, corrigindo a velocidade do som pela
          temperatura do ar e, acima de {DRAG_DEPTH_THRESHOLD} m, o arrasto
          da pedra.
        </Typography>
      </Box>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleCalculate();
        }}
      >
        <Stack spacing={3}>
          <TextField
            id="time-input"
            label="Tempo até ouvir a pedra bater no fundo (s)"
            type="number"
            value={timeInput}
            onChange={(e) => {
              setTimeInput(e.target.value);
              clearError('time');
            }}
            inputProps={{ step: 'any', min: 0 }}
            fullWidth
            error={!!errors.time}
            helperText={errors.time ?? ' '}
          />

          <TextField
            id="height-input"
            label="Altura de onde a pedra foi solta (m)"
            type="number"
            value={heightInput}
            onChange={(e) => {
              setHeightInput(e.target.value);
              clearError('height');
            }}
            inputProps={{ step: 'any', min: 0 }}
            fullWidth
            error={!!errors.height}
            helperText={errors.height ?? ' '}
          />

          <TextField
            id="temperature-input"
            label="Temperatura do ar (°C)"
            type="number"
            value={temperatureInput}
            onChange={(e) => {
              setTemperatureInput(e.target.value);
              clearError('temperature');
            }}
            inputProps={{
              step: 'any',
              min: MIN_AIR_TEMPERATURE,
              max: MAX_AIR_TEMPERATURE,
            }}
            fullWidth
            error={!!errors.temperature}
            helperText={
              errors.temperature ??
              `Entre ${MIN_AIR_TEMPERATURE} e ${MAX_AIR_TEMPERATURE} °C`
            }
          />

          <TextField
            id="rock-type-input"
            select
            label="Tipo de rocha"
            value={rockType}
            onChange={(e) => setRockType(e.target.value as RockType)}
            fullWidth
          >
            {ROCK_TYPE_OPTIONS.map((option) => (
              <MenuItem key={option.value} value={option.value}>
                {option.label}
              </MenuItem>
            ))}
          </TextField>

          <TextField
            id="rock-shape-input"
            select
            label="Formato da rocha"
            value={rockShape}
            onChange={(e) => setRockShape(e.target.value as RockShape)}
            fullWidth
          >
            {ROCK_SHAPE_OPTIONS.map((option) => (
              <MenuItem key={option.value} value={option.value}>
                {option.label}
              </MenuItem>
            ))}
          </TextField>

          <Button
            type="submit"
            variant="contained"
            size="large"
            fullWidth
            sx={{ minHeight: 44 }}
          >
            Calcular
          </Button>
        </Stack>
      </form>

      {result !== null && (
        <Box sx={{ mt: 4 }}>
          <Alert severity="success" icon={<CheckCircleOutlineIcon />}>
            <Typography variant="h6">Profundidade estimada</Typography>
            <Typography variant="h4">{result.depth.toFixed(2)} m</Typography>
            <Typography variant="body2" sx={{ mt: 1 }}>
              Velocidade do som: {result.speedOfSound.toFixed(2)} m/s
            </Typography>
            <Typography variant="body2">
              Profundidade sem arrasto (H): {result.depthWithoutDrag.toFixed(2)}{' '}
              m
            </Typography>
            <Typography variant="body2">
              {result.dragApplied
                ? `Correção de arrasto: −${result.dragCorrection.toFixed(2)} m`
                : `Correção de arrasto não aplicada (H até ${DRAG_DEPTH_THRESHOLD} m)`}
            </Typography>
          </Alert>
        </Box>
      )}
    </Container>
  );
}
