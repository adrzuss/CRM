// Set new default font family and font color to mimic Bootstrap's default styling
Chart.defaults.global.defaultFontFamily = 'Nunito', '-apple-system,system-ui,BlinkMacSystemFont,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif';
Chart.defaults.global.defaultFontColor = '#858796';

// Pie Chart Example
var ctx = document.getElementById("myPieChart");
var tipoPagos;
var cantPagos;
var coloresPie;


var ctx2 = document.getElementById("myPieChart2");
var ctx3 = document.getElementById("myPieChart3");
var nombresRubros;
var ventasRubros;
var cantidadRubros;

coloresPie = ['#1150af', '#008060', '#bb1133', '#eb4315ff', '#f6a22d', '#80184eff'];
coloresPieHover = ['#1870F5','#00EDB2', '#FF1746', '#ec6e4bff', '#fac06eff', '#81345cff']

// Paleta moderna - Tailwind CSS vibrantes equilibrados (indices 0-15 conservados)
// coloresPie2: 50 colores. coloresPieHover2[i] = coloresPie2[i] en HSL con
// L menos 10 puntos porcentuales (mismo tono y saturacion). Mantener ambos
// arrays en el mismo orden: indice i = rubro i del grafico.
coloresPie2 = ['#EF4444', '#F97316', '#F59E0B', '#EAB308',
               '#84CC16', '#22C55E', '#10B981', '#14B8A6',
               '#06B6D4', '#3F5EA9', '#3B82F6', '#6366F1',
               '#8B5CF6', '#A855F7', '#D946EF', '#EC4899',
               '#3980C6', '#CC3353', '#2DD23A', '#7A49CA',
               '#D0A143', '#3DD6D0', '#CF59B1', '#8ED454',
               '#4E65DA', '#C64B39', '#39C674', '#A22DD2',
               '#CACA49', '#43A7D0', '#D63D7D', '#67CF59',
               '#5039C6', '#DA8E4E', '#33CCA6', '#CC33C5',
               '#99CC33', '#4378D0', '#CC3340', '#41DC62',
               '#8033CC', '#D4BA54', '#4ECDDA', '#C63991',
               '#65CC33', '#2D33D2', '#CA6A49', '#54D49A',
               '#B549CA', '#C3D63D'];
coloresPieHover2 = ['#EB1515', '#D65B06', '#C57F08', '#B98D06',
                    '#669E11', '#1A9A49', '#0C8A60', '#0F8A7C',
                    '#058BA2', '#314984', '#0B63F3', '#3438ED',
                    '#692CF3', '#8F24F5', '#CF17EB', '#E71A7F',
                    '#2E669E', '#A32942', '#24A82E', '#6133AD',
                    '#B3862D', '#27B9B3', '#BE379C', '#74C431',
                    '#2A45CB', '#9E3C2E', '#2E9E5D', '#8224A8',
                    '#ADAD33', '#2D8CB3', '#B92764', '#47BE37',
                    '#402E9E', '#CB742A', '#29A385', '#A3299E',
                    '#7AA329', '#2D5FB3', '#A32933', '#24C647',
                    '#6629A3', '#C4A631', '#2ABCCB', '#9E2E74',
                    '#51A329', '#2429A8', '#AD5233', '#31C481',
                    '#9933AD', '#A7B927'];


window.onload = () => {
  const titulosPie = document.getElementById('coloresPie');
  for(let i = 0; i < tipoPagos.length; i++){
    titulosPie.innerHTML += '<span class="mr-2">  <i class="fas fa-circle" style="color:' + coloresPie[i] + '"></i> ' + tipoPagos[i] + ' </span>';
  }
  
}

var myPieChart = new Chart(ctx, {
  type: 'doughnut',
  data: {
    labels: tipoPagos,
    datasets: [{
      data: cantPagos,
      backgroundColor: coloresPie,
      hoverBackgroundColor: coloresPieHover,
      hoverBorderColor: "rgba(234, 236, 244, 1)",
    }],
  },
  options: {
    maintainAspectRatio: false,
    tooltips: {
      backgroundColor: "rgb(255,255,255)",
      bodyFontColor: "#858796",
      borderColor: '#dddfeb',
      borderWidth: 1,
      xPadding: 15,
      yPadding: 15,
      displayColors: false,
      caretPadding: 10,
    },
    legend: {
      display: false
    },
    cutoutPercentage: 50,
  },
});

var myPieChart2 = new Chart(ctx2, {
  type: 'pie',
  data: {
    labels: nombresRubros,
    datasets: [{
      data: ventasRubros,
      backgroundColor: coloresPie2,
      hoverBackgroundColor: coloresPieHover2,
      hoverBorderColor: "rgba(234, 236, 244, 1)",
    }],
  },
  options: {
    maintainAspectRatio: false,
    tooltips: {
      backgroundColor: "rgb(255,255,255)",
      bodyFontColor: "#858796",
      borderColor: '#dddfeb',
      borderWidth: 1,
      xPadding: 15,
      yPadding: 15,
      displayColors: false,
      caretPadding: 10,
    },
    legend: {
      display: false
    },
    cutoutPercentage: 0,
  },
});

var myPieChart3 = new Chart(ctx3, {
  type: 'pie',
  data: {
    labels: nombresRubros,
    datasets: [{
      data: cantidadRubros,
      backgroundColor: coloresPie2,
      hoverBackgroundColor: coloresPieHover2,
      hoverBorderColor: "rgba(234, 236, 244, 1)",
    }],
  },
  options: {
    maintainAspectRatio: false,
    tooltips: {
      backgroundColor: "rgb(255,255,255)",
      bodyFontColor: "#858796",
      borderColor: '#dddfeb',
      borderWidth: 1,
      xPadding: 15,
      yPadding: 15,
      displayColors: false,
      caretPadding: 10,
    },
    legend: {
      display: false
    },
    cutoutPercentage: 0,
  },
});
