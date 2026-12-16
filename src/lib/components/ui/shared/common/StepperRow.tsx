import { Container, Text } from "@react-three/uikit";

interface StepperRowProps {
  label: string;
  value: number;
  onChange: (nextValue: number) => void;
  step?: number;
  min?: number;
  max?: number;
  unit?: string;
  decimals?: number;
}

export function StepperRow({
  label,
  value,
  onChange,
  step = 0.5,
  min = -Infinity,
  max = Infinity,
  unit = "",
  decimals = 1,
}: StepperRowProps) {
  const safeValue = Number.isFinite(value) ? value : min;
  const canDecrement = safeValue - step >= min;
  const canIncrement = safeValue + step <= max;

  const handleDecrement = () => {
    if (canDecrement) {
      onChange(Math.max(min, safeValue - step));
    }
  };

  const handleIncrement = () => {
    if (canIncrement) {
      onChange(Math.min(max, safeValue + step));
    }
  };

  const formattedValue = unit
    ? `${safeValue.toFixed(decimals)} ${unit}`
    : safeValue.toFixed(decimals);

  return (
    <Container
      flexDirection="row"
      alignItems="center"
      justifyContent="space-between"
      gap={12}
    >
      <Text fontSize={14} color="#e2e8f0" width={60}>
        {label}
      </Text>

      <Container flexDirection="row" alignItems="center" gap={8}>
        <Container
          width={32}
          height={32}
          borderRadius={6}
          backgroundColor={canDecrement ? "#334155" : "#1e293b"}
          hover={{ backgroundColor: canDecrement ? "#475569" : "#1e293b" }}
          alignItems="center"
          justifyContent="center"
          cursor={canDecrement ? "pointer" : "default"}
          onClick={handleDecrement}
        >
          <Text fontSize={16} color={canDecrement ? "#ffffff" : "#64748b"}>
            -
          </Text>
        </Container>

        <Text fontSize={14} color="#ffffff" width={58} textAlign="center">
          {formattedValue}
        </Text>

        <Container
          width={32}
          height={32}
          borderRadius={6}
          backgroundColor={canIncrement ? "#334155" : "#1e293b"}
          hover={{ backgroundColor: canIncrement ? "#475569" : "#1e293b" }}
          alignItems="center"
          justifyContent="center"
          cursor={canIncrement ? "pointer" : "default"}
          onClick={handleIncrement}
        >
          <Text fontSize={16} color={canIncrement ? "#ffffff" : "#64748b"}>
            +
          </Text>
        </Container>
      </Container>
    </Container>
  );
}
